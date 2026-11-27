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
    main.load_bundle.cache_clear()
    response = client.get("/model-info")
    assert response.status_code == 200
    assert response.json()["status"] == "training_pending"
    main.load_bundle.cache_clear()


def test_prediction_requires_backend_token():
    response = client.post("/predict", json={"features": FEATURES})
    assert response.status_code == 401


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
    main.load_bundle.cache_clear()
    response = client.post(
        "/predict",
        json={"features": FEATURES},
        headers={"x-ml-service-token": SERVICE_TOKEN},
    )
    assert response.status_code == 503
    assert "No prediction" in response.json()["detail"]
    main.load_bundle.cache_clear()


def test_prediction_uses_trained_artifact_when_available():
    if not main.model_available():
        return
    response = client.post(
        "/predict",
        json={"features": FEATURES},
        headers={"x-ml-service-token": SERVICE_TOKEN},
    )
    assert response.status_code == 200
    body = response.json()
    assert 0 <= body["risk_probability"] <= 1
    assert body["model_version"].startswith("pima-logistic-")
