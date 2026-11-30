# GlucoCare ML service

FastAPI service for a trained scikit-learn educational screening model. It stores
no user or patient data. Prediction requests are accepted only from the backend
with the configured `ML_SERVICE_TOKEN`.

## Local setup (Windows PowerShell)

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe training\train_model.py
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

Train before starting the service. Training fetches OpenML dataset 37, which
records the original UCI Pima Indians Diabetes data as public, parses its ARFF
file, converts zero-coded missing measurements to missing values in both
training and inference, and fits a median-imputation + scaling +
logistic-regression pipeline. A deterministic stratified 75/25 split produces
evaluation metrics in
`evaluation/metrics.json`. The SHA-256 checksum and data source are recorded in
the metadata embedded with the ignored local model artifact at
`models/diabetes_model.joblib`.

For production, set `NODE_ENV=production` (or `APP_ENV=production`) and provide
the same non-development `ML_SERVICE_TOKEN` to this service and the Node
backend. The service refuses to start with its development token in production.
Use a random token of at least 32 characters. Trained artifacts record the Python,
NumPy, SciPy, scikit-learn, and joblib versions; retrain and redeploy the model
when any of those runtime versions change.
`GET /health` reports `model_loaded: true` only after the artifact has loaded
and its feature schema and classifier have been validated; an unreadable or
incompatible artifact makes `/model-info` and `/predict` return HTTP 503.

## API

- `GET /health` — service status and whether the validated model is loaded.
- `GET /model-info` — dataset, version, evaluation metrics, and scope warning.
- `POST /predict` — backend-only; requires `x-ml-service-token` and a validated
  `features` object. Returns a model probability and version.

If no model artifact exists, `/predict` returns HTTP 503. It never substitutes a
placeholder score. API tests also cover invalid inputs and service-token checks:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

The trained-artifact inference test is skipped when Windows Application Control
blocks a required SciPy native library. In that case the test suite validates
the API contract and degraded readiness behavior, but the artifact must still
be verified on a host that permits the dependency before deployment.

## Dataset limitation

The source contains 768 historical records for Pima women aged 21 and older. It
is a narrow cohort, not representative evidence for everyone, and the model has
not been clinically validated. The output is educational only—not diagnosis,
medical advice, or a treatment recommendation. A high held-out ROC-AUC does not
establish clinical utility or fairness.
