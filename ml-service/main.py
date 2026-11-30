"""GlucoCare's private FastAPI service for trained-model inference."""

import hmac
import logging
import os
import pickle
import sys
from functools import lru_cache
from importlib.metadata import version
from pathlib import Path
from typing import Annotated, Protocol, TypedDict, cast

import joblib
import numpy as np
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field

MODEL_PATH = Path(__file__).parent / "models" / "diabetes_model.joblib"
DEV_TOKEN = "dev-ml-service-token-change-this"
IS_PRODUCTION = os.getenv("APP_ENV") == "production" or os.getenv("NODE_ENV") == "production"
CONFIGURED_TOKEN = os.getenv("ML_SERVICE_TOKEN")
if IS_PRODUCTION and (
    not CONFIGURED_TOKEN or CONFIGURED_TOKEN.startswith("dev-") or len(CONFIGURED_TOKEN) < 32
):
    raise RuntimeError("Set a strong, matching ML_SERVICE_TOKEN for production.")
ML_SERVICE_TOKEN = CONFIGURED_TOKEN or DEV_TOKEN
RUNTIME_VERSIONS = {
    "python": f"{sys.version_info.major}.{sys.version_info.minor}",
    "numpy": version("numpy"),
    "scipy": version("scipy"),
    "scikit-learn": version("scikit-learn"),
    "joblib": version("joblib"),
}

LOGGER = logging.getLogger(__name__)
FEATURE_NAMES = [
    "pregnancies",
    "glucose",
    "bloodPressure",
    "skinThickness",
    "insulin",
    "bmi",
    "diabetesPedigreeFunction",
    "age",
]
ZERO_CODED_MISSING_FEATURES = [
    "glucose",
    "bloodPressure",
    "skinThickness",
    "insulin",
    "bmi",
]


class ProbabilityPipeline(Protocol):
    classes_: np.ndarray

    def predict_proba(self, values: np.ndarray) -> np.ndarray: ...


class ModelMetadata(TypedDict):
    model_version: str
    feature_names: list[str]
    runtime_versions: dict[str, str]


class ModelBundle(TypedDict):
    pipeline: ProbabilityPipeline
    metadata: ModelMetadata

app = FastAPI(title="GlucoCare ML Service", version="1.0.0")


class RiskFeatures(BaseModel):
    model_config = ConfigDict(extra="forbid")

    pregnancies: int = Field(ge=0, le=20)
    glucose: float = Field(ge=0, le=300)
    bloodPressure: float = Field(ge=0, le=200)
    skinThickness: float = Field(ge=0, le=100)
    insulin: float = Field(ge=0, le=1000)
    bmi: float = Field(ge=0, le=100)
    diabetesPedigreeFunction: float = Field(ge=0, le=3)
    age: int = Field(ge=21, le=100)


class PredictionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    features: RiskFeatures


def model_available() -> bool:
    return MODEL_PATH.is_file() and load_bundle() is not None


@lru_cache(maxsize=1)
def _load_bundle(artifact_path: Path, _file_signature: tuple[int, int]) -> ModelBundle | None:
    try:
        artifact = joblib.load(artifact_path)
        if not isinstance(artifact, dict):
            raise ValueError("Artifact root must be a mapping.")

        metadata = artifact.get("metadata")
        pipeline = artifact.get("pipeline")
        if not isinstance(metadata, dict):
            raise ValueError("Artifact metadata is missing.")
        if metadata.get("feature_names") != FEATURE_NAMES:
            raise ValueError("Artifact feature schema does not match the API.")
        if not isinstance(metadata.get("model_version"), str):
            raise ValueError("Artifact model version is missing.")
        if metadata.get("runtime_versions") != RUNTIME_VERSIONS:
            raise ValueError("Artifact runtime versions do not match this service.")
        if not callable(getattr(pipeline, "predict_proba", None)):
            raise ValueError("Artifact does not contain a probability classifier.")

        classes = np.asarray(getattr(pipeline, "classes_", []))
        if classes.ndim != 1 or 1 not in classes:
            raise ValueError("Artifact classifier does not contain the positive class.")
        return cast(ModelBundle, artifact)
    except (
        AttributeError,
        EOFError,
        ImportError,
        OSError,
        pickle.UnpicklingError,
        TypeError,
        ValueError,
    ):
        LOGGER.exception("The trained model artifact could not be loaded or validated.")
        return None


def load_bundle() -> ModelBundle | None:
    try:
        artifact_stat = MODEL_PATH.stat()
    except FileNotFoundError:
        return None
    signature = (artifact_stat.st_mtime_ns, artifact_stat.st_size)
    return _load_bundle(MODEL_PATH, signature)


def require_internal_token(
    token: Annotated[str | None, Header(alias="x-ml-service-token")] = None,
) -> None:
    if not token or not hmac.compare_digest(token, ML_SERVICE_TOKEN):
        raise HTTPException(status_code=401, detail="Invalid service credentials.")


@app.get("/health")
def health():
    return {"status": "up", "model_loaded": model_available()}


@app.get("/model-info")
def model_info():
    if not model_available():
        if MODEL_PATH.is_file():
            raise HTTPException(status_code=503, detail="The trained model artifact is unavailable.")
        return {
            "status": "training_pending",
            "message": "Train the documented model before using screening.",
        }
    bundle = load_bundle()
    if bundle is None:
        raise HTTPException(status_code=503, detail="The trained model artifact is unavailable.")
    return {"status": "ready", **bundle["metadata"]}


@app.post("/predict", dependencies=[Depends(require_internal_token)])
def predict(request: PredictionRequest):
    if not model_available():
        raise HTTPException(status_code=503, detail="The trained model is unavailable. No prediction is available.")

    bundle = load_bundle()
    if bundle is None:
        raise HTTPException(status_code=503, detail="The trained model is unavailable. No prediction is available.")
    values = request.features.model_dump()
    frame = np.asarray([[values[name] for name in bundle["metadata"]["feature_names"]]], dtype=float)
    for feature_name in ZERO_CODED_MISSING_FEATURES:
        feature_index = bundle["metadata"]["feature_names"].index(feature_name)
        if frame[0, feature_index] == 0:
            frame[0, feature_index] = np.nan
    classifier = bundle["pipeline"]
    try:
        probabilities = np.asarray(classifier.predict_proba(frame)[0], dtype=float)
        positive_index = list(classifier.classes_).index(1)
    except (AttributeError, ImportError, OSError, TypeError, ValueError):
        LOGGER.exception("The trained model failed to produce a prediction.")
        raise HTTPException(status_code=503, detail="The trained model could not process this request.") from None
    if (
        probabilities.ndim != 1
        or probabilities.size != len(classifier.classes_)
        or not np.isfinite(probabilities).all()
        or np.any(probabilities < 0)
        or np.any(probabilities > 1)
        or not np.isclose(probabilities.sum(), 1)
        or not 0 <= probabilities[positive_index] <= 1
    ):
        LOGGER.error("The trained model returned invalid probabilities.")
        raise HTTPException(status_code=503, detail="The trained model returned an invalid result.")
    return {
        "risk_probability": float(probabilities[positive_index]),
        "model_version": bundle["metadata"]["model_version"],
        "disclaimer": "Educational screening only; not a medical diagnosis.",
    }
