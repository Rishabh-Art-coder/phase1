"""GlucoCare's private FastAPI service for trained-model inference."""

import hmac
import os
from functools import lru_cache
from pathlib import Path
from typing import Annotated

import joblib
import numpy as np
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, ConfigDict, Field

MODEL_PATH = Path(__file__).parent / "models" / "diabetes_model.joblib"
DEV_TOKEN = "dev-ml-service-token-change-this"
ML_SERVICE_TOKEN = os.getenv("ML_SERVICE_TOKEN", DEV_TOKEN)
if os.getenv("APP_ENV") == "production" and ML_SERVICE_TOKEN.startswith("dev-"):
    raise RuntimeError("Set a strong ML_SERVICE_TOKEN for production.")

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
    return MODEL_PATH.is_file()


@lru_cache(maxsize=1)
def load_bundle() -> dict:
    return joblib.load(MODEL_PATH)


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
        return {
            "status": "training_pending",
            "message": "Train the documented model before using screening.",
        }
    return {"status": "ready", **load_bundle()["metadata"]}


@app.post("/predict", dependencies=[Depends(require_internal_token)])
def predict(request: PredictionRequest):
    if not model_available():
        raise HTTPException(status_code=503, detail="Model is not trained. No prediction is available.")

    bundle = load_bundle()
    values = request.features.model_dump()
    frame = np.asarray([[values[name] for name in bundle["metadata"]["feature_names"]]], dtype=float)
    classifier = bundle["pipeline"]
    probabilities = classifier.predict_proba(frame)[0]
    positive_index = list(classifier.classes_).index(1)
    return {
        "risk_probability": float(probabilities[positive_index]),
        "model_version": bundle["metadata"]["model_version"],
        "disclaimer": "Educational screening only; not a medical diagnosis.",
    }
