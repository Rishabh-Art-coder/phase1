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
file, converts zero-coded missing measurements to missing values, and fits a
median-imputation + scaling + logistic-regression pipeline. A deterministic
stratified 75/25 split produces evaluation metrics in
`evaluation/metrics.json`. The SHA-256 checksum and data source are recorded in
the metadata embedded with the ignored local model artifact at
`models/diabetes_model.joblib`.

## API

- `GET /health` — service status and whether a model artifact exists.
- `GET /model-info` — dataset, version, evaluation metrics, and scope warning.
- `POST /predict` — backend-only; requires `x-ml-service-token` and a validated
  `features` object. Returns a model probability and version.

If no model artifact exists, `/predict` returns HTTP 503. It never substitutes a
placeholder score. API tests also cover invalid inputs and service-token checks:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

## Dataset limitation

The source contains 768 historical records for Pima women aged 21 and older. It
is a narrow cohort, not representative evidence for everyone, and the model has
not been clinically validated. The output is educational only—not diagnosis,
medical advice, or a treatment recommendation. A high held-out ROC-AUC does not
establish clinical utility or fairness.
