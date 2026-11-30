"""Download the public Pima dataset, evaluate a pipeline, and save its artifact."""

import hashlib
import io
import json
import sys
from datetime import datetime, timezone
from importlib.metadata import version as package_version
from pathlib import Path
from urllib.request import Request, urlopen

import joblib
import numpy as np
from scipy.io import arff
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
MODEL_PATH = ROOT / "models" / "diabetes_model.joblib"
METRICS_PATH = ROOT / "evaluation" / "metrics.json"
DATASET_URL = "https://www.openml.org/data/v1/download/37/diabetes.arff"
SOURCE = "OpenML dataset 37 (Pima Indians Diabetes; original UCI dataset)"
FEATURES = [
    "pregnancies",
    "glucose",
    "bloodPressure",
    "skinThickness",
    "insulin",
    "bmi",
    "diabetesPedigreeFunction",
    "age",
]
SOURCE_FEATURES = ["preg", "plas", "pres", "skin", "insu", "mass", "pedi", "age"]


def load_dataset() -> tuple[np.ndarray, np.ndarray, str]:
    request = Request(DATASET_URL, headers={"User-Agent": "GlucoCare-AI-Educational-Project/1.0"})
    with urlopen(request, timeout=30) as response:
        raw = response.read()
    digest = hashlib.sha256(raw).hexdigest()
    records, metadata = arff.loadarff(io.StringIO(raw.decode("utf-8")))
    if not set(SOURCE_FEATURES + ["class"]).issubset(metadata.names()) or len(records) < 100:
        raise ValueError("The downloaded dataset did not match the expected OpenML schema.")
    labels = [
        value.decode("utf-8") if isinstance(value, bytes) else str(value)
        for value in records["class"]
    ]
    target_map = {"tested_negative": 0, "tested_positive": 1}
    if any(label not in target_map for label in labels):
        raise ValueError("The dataset contains an unexpected target label.")
    features = np.column_stack([records[name].astype(float) for name in SOURCE_FEATURES])
    features[:, [1, 2, 3, 4, 5]] = np.where(
        features[:, [1, 2, 3, 4, 5]] == 0,
        np.nan,
        features[:, [1, 2, 3, 4, 5]],
    )
    targets = np.asarray([target_map[label] for label in labels], dtype=int)
    return features, targets, digest


def train() -> dict:
    features, targets, dataset_sha256 = load_dataset()
    x_train, x_test, y_train, y_test = train_test_split(
        features,
        targets,
        test_size=0.25,
        random_state=42,
        stratify=targets,
    )
    pipeline = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
        ("classifier", LogisticRegression(max_iter=2000, class_weight="balanced", random_state=42)),
    ])
    pipeline.fit(x_train, y_train)
    probabilities = pipeline.predict_proba(x_test)[:, list(pipeline.classes_).index(1)]
    predictions = (probabilities >= 0.5).astype(int)
    metrics = {
        "test_rows": int(len(y_test)),
        "roc_auc": float(roc_auc_score(y_test, probabilities)),
        "accuracy_at_0_5": float(accuracy_score(y_test, predictions)),
        "sensitivity_at_0_5": float(recall_score(y_test, predictions, zero_division=0)),
        "precision_at_0_5": float(precision_score(y_test, predictions, zero_division=0)),
        "confusion_matrix_at_0_5": confusion_matrix(y_test, predictions).tolist(),
    }
    version = f"pima-logistic-{dataset_sha256[:12]}"
    metadata = {
        "model_version": version,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "source": SOURCE,
        "dataset_rows": int(features.shape[0]),
        "dataset_sha256": dataset_sha256,
        "feature_names": FEATURES,
        "runtime_versions": {
            "python": f"{sys.version_info.major}.{sys.version_info.minor}",
            "numpy": package_version("numpy"),
            "scipy": package_version("scipy"),
            "scikit-learn": package_version("scikit-learn"),
            "joblib": package_version("joblib"),
        },
        "evaluation": metrics,
        "scope_warning": (
            "The historical source cohort is Pima women aged 21 and older. "
            "This model is not validated for other populations and is not a diagnosis."
        ),
    }
    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    METRICS_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"pipeline": pipeline, "metadata": metadata}, MODEL_PATH)
    METRICS_PATH.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(metadata, indent=2))
    print(f"Saved trained model: {MODEL_PATH}")
    return metadata


if __name__ == "__main__":
    train()
