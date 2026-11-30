import os
import subprocess
import sys

import numpy as np
import pytest
from fastapi.testclient import TestClient

import main

client = TestClient(main.app)
SERVICE_TOKEN = "dev-ml-service-token-change-this"
FEATURES = {
    "pregnancies": 2,
    "glucose": 120,
    "bloodPressure": 70,
    "skinThickness": 20,
    "insulin": 80,
    "bmi": 27.5,
    "diabetesPedigreeFunction": 0.4,
    "age": 35,
}


def test_health_reports_model_availability():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "up"
    assert isinstance(response.json()["model_loaded"], bool)


def test_model_info_is_explicit_when_training_has_not_run(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "MODEL_PATH", tmp_path / "not-trained.joblib")
    main._load_bundle.cache_clear()
    response = client.get("/model-info")
    assert response.status_code == 200
    assert response.json()["status"] == "training_pending"
    main._load_bundle.cache_clear()


def test_health_does_not_report_an_unreadable_artifact_as_loaded(monkeypatch, tmp_path):
    artifact = tmp_path / "unreadable.joblib"
    artifact.write_bytes(b"model")
    monkeypatch.setattr(main, "MODEL_PATH", artifact)

    def blocked_model_load(path):
        assert path == artifact
        raise ImportError("blocked dependency")

    monkeypatch.setattr(main.joblib, "load", blocked_model_load)
    main._load_bundle.cache_clear()

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json()["model_loaded"] is False
    main._load_bundle.cache_clear()


def test_model_info_returns_service_unavailable_for_unreadable_artifact(monkeypatch, tmp_path):
    artifact = tmp_path / "unreadable.joblib"
    artifact.write_bytes(b"model")
    monkeypatch.setattr(main, "MODEL_PATH", artifact)

    def blocked_model_load(path):
        assert path == artifact
        raise ImportError("blocked dependency")

    monkeypatch.setattr(main.joblib, "load", blocked_model_load)
    main._load_bundle.cache_clear()

    response = client.get("/model-info")

    assert response.status_code == 503
    assert "unavailable" in response.json()["detail"]
    main._load_bundle.cache_clear()


def test_model_info_rejects_artifact_from_different_runtime(monkeypatch, tmp_path):
    artifact = tmp_path / "incompatible.joblib"
    artifact.write_bytes(b"model")

    class FakePipeline:
        classes_ = np.asarray([0, 1])

        def predict_proba(self, values):
            assert values.shape == (1, len(main.FEATURE_NAMES))
            return np.asarray([[0.5, 0.5]])

    incompatible_bundle = {
        "metadata": {
            "feature_names": main.FEATURE_NAMES,
            "model_version": "incompatible-model",
            "runtime_versions": {**main.RUNTIME_VERSIONS, "scikit-learn": "different"},
        },
        "pipeline": FakePipeline(),
    }
    monkeypatch.setattr(main, "MODEL_PATH", artifact)

    def load_incompatible_bundle(path):
        assert path == artifact
        return incompatible_bundle

    monkeypatch.setattr(main.joblib, "load", load_incompatible_bundle)
    main._load_bundle.cache_clear()

    response = client.get("/model-info")

    assert response.status_code == 503
    assert "unavailable" in response.json()["detail"]
    main._load_bundle.cache_clear()


def test_model_loader_retries_after_artifact_is_replaced(monkeypatch, tmp_path):
    artifact = tmp_path / "model.joblib"
    artifact.write_bytes(b"stale")

    class FakePipeline:
        classes_ = np.asarray([0, 1])

        def predict_proba(self, values):
            return np.asarray([[0.5, 0.5]])

    stale_bundle = {
        "metadata": {
            "feature_names": main.FEATURE_NAMES,
            "model_version": "stale-model",
            "runtime_versions": {**main.RUNTIME_VERSIONS, "scikit-learn": "different"},
        },
        "pipeline": FakePipeline(),
    }
    fresh_bundle = {
        "metadata": {
            "feature_names": main.FEATURE_NAMES,
            "model_version": "fresh-model",
            "runtime_versions": main.RUNTIME_VERSIONS,
        },
        "pipeline": FakePipeline(),
    }
    loaded_bundles = iter((stale_bundle, fresh_bundle))
    monkeypatch.setattr(main, "MODEL_PATH", artifact)
    monkeypatch.setattr(main.joblib, "load", lambda _path: next(loaded_bundles))
    main._load_bundle.cache_clear()

    assert main.load_bundle() is None
    artifact.write_bytes(b"fresh compatible model artifact")
    assert main.load_bundle() is fresh_bundle
    main._load_bundle.cache_clear()


def test_prediction_requires_backend_token():
    response = client.post("/predict", json={"features": FEATURES})
    assert response.status_code == 401


def test_production_rejects_missing_internal_token():
    environment = os.environ.copy()
    environment.pop("APP_ENV", None)
    environment.pop("ML_SERVICE_TOKEN", None)
    environment["NODE_ENV"] = "production"

    result = subprocess.run(
        [sys.executable, "-c", "import main"],
        cwd=main.Path(__file__).resolve().parents[1],
        env=environment,
        capture_output=True,
        text=True,
        check=False,
    )

    assert result.returncode != 0
    assert "ML_SERVICE_TOKEN" in result.stderr


def test_prediction_rejects_out_of_range_features():
    invalid_features = {**FEATURES, "age": 12}
    response = client.post(
        "/predict",
        json={"features": invalid_features},
        headers={"x-ml-service-token": SERVICE_TOKEN},
    )
    assert response.status_code == 422


def test_prediction_returns_503_without_a_trained_model(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "MODEL_PATH", tmp_path / "not-trained.joblib")
    main._load_bundle.cache_clear()
    response = client.post(
        "/predict",
        json={"features": FEATURES},
        headers={"x-ml-service-token": SERVICE_TOKEN},
    )
    assert response.status_code == 503
    assert "No prediction" in response.json()["detail"]
    main._load_bundle.cache_clear()


def test_prediction_preserves_training_missing_value_preprocessing(monkeypatch, tmp_path):
    observed_frame = []

    class FakePipeline:
        classes_ = np.asarray([0, 1])

        def predict_proba(self, values):
            observed_frame.append(values.copy())
            return np.asarray([[0.3, 0.7]])

    bundle = {
        "pipeline": FakePipeline(),
        "metadata": {
            "model_version": "test-model",
            "feature_names": main.FEATURE_NAMES,
        },
    }
    artifact = tmp_path / "model.joblib"
    artifact.write_bytes(b"test artifact")
    monkeypatch.setattr(main, "MODEL_PATH", artifact)
    monkeypatch.setattr(main, "load_bundle", lambda: bundle)
    features = {
        **FEATURES,
        "glucose": 0,
        "bloodPressure": 0,
        "skinThickness": 0,
        "insulin": 0,
        "bmi": 0,
        "pregnancies": 0,
    }

    response = client.post(
        "/predict",
        json={"features": features},
        headers={"x-ml-service-token": SERVICE_TOKEN},
    )

    assert response.status_code == 200
    assert response.json()["risk_probability"] == pytest.approx(0.7)
    assert response.json()["model_version"] == "test-model"
    assert observed_frame[0].shape == (1, len(main.FEATURE_NAMES))
    for feature_name in main.ZERO_CODED_MISSING_FEATURES:
        assert np.isnan(observed_frame[0][0, main.FEATURE_NAMES.index(feature_name)])
    assert observed_frame[0][0, main.FEATURE_NAMES.index("pregnancies")] == 0


def test_prediction_uses_trained_artifact_when_available():
    if not main.MODEL_PATH.is_file():
        pytest.skip("No trained model artifact is present.")
    try:
        main.joblib.load(main.MODEL_PATH)
    except ImportError as error:
        if "Application Control policy has blocked" in str(error):
            pytest.skip(f"Host policy blocks the SciPy native runtime: {error}")
        raise
    response = client.post(
        "/predict",
        json={"features": FEATURES},
        headers={"x-ml-service-token": SERVICE_TOKEN},
    )
    assert response.status_code == 200
    body = response.json()
    assert 0 <= body["risk_probability"] <= 1
    assert body["model_version"].startswith("pima-logistic-")
