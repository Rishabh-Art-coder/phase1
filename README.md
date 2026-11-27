# GlucoCare AI

A role-based healthcare web app for diabetes education and tracking. This is a
final-year project, not a medical device. Risk output is educational screening
only, not diagnosis, treatment, or an emergency service.

## Architecture

```text
React + Vite browser
        │ same-origin credentials / JSON API
        ▼
Node.js + Express ─────► MongoDB
        │ private token-authenticated HTTP
        ▼
Python FastAPI + scikit-learn
        │ (assistant requests only)
        └──────────────────────► Google Gemini API (or OpenAI)
```

The browser never receives MongoDB, ML-service, or AI-provider credentials.
Doctor record access requires a patient to share records on an appointment.
Details and the full source tree are in
[docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md).

## Prerequisites

- Node.js 18 or newer
- Python 3.10 or newer (`py` launcher is used in the PowerShell commands below)
- A running MongoDB instance or MongoDB Atlas connection string
- Optional: a Google AI Studio Gemini API key (default provider) or OpenAI key

## Run locally (Windows PowerShell)

Run each service in its own terminal. From the repository root:

### 1. Backend and MongoDB

Start MongoDB locally, or use a MongoDB Atlas URI. Then:

```powershell
cd backend
copy .env.example .env
# Edit .env and set MONGODB_URI and a unique JWT_SECRET.
npm install
```

Set private owner credentials in `backend/.env`, then create the owner admin
account once (safe to rerun; an existing owner account is not reset):

```powershell
npm run create-admin
npm run dev
```

The admin can add doctor accounts from **User management**. Patient accounts
can self-register. Keep `.env` private; never put API keys in `frontend/`.

### 2. ML service

```powershell
cd ml-service
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe training\train_model.py
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

Training downloads the public OpenML 37 / UCI Pima dataset, evaluates a
scikit-learn pipeline on a held-out split, then creates the local model artifact.
The artifact is intentionally not committed; repeat training on a fresh checkout.
The Node and ML services must use the same `ML_SERVICE_TOKEN`. The development
default is shared by the sample configuration; set a strong, matching value in
both processes for deployment.

### 3. Frontend

```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`. The API listens at `http://localhost:5000` and the
ML service at `http://localhost:8000`.

### AI assistant setup

For Google AI Studio, set `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, and optionally
`GEMINI_MODEL=gemini-3.5-flash-lite` in `backend/.env`, then restart Express.
Alternatively choose `AI_PROVIDER=openai` and configure `OPENAI_API_KEY` and
`OPENAI_MODEL`. The key stays server-side; without a valid configured key the
assistant returns an explicit error, never a canned or fake answer. Users must
separately consent before each question is sent to the selected provider.

## Test and build

```powershell
# Backend tests
cd backend
npm test

# Full MongoDB + ML API integration test (run after starting the trained ML service)
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017/glucocare_test_$(Get-Date -Format 'yyyyMMddHHmmss')"
$env:ML_SERVICE_URL = "http://127.0.0.1:8000"
$env:ML_SERVICE_TOKEN = "dev-ml-service-token-change-this"
npm run test:integration
Remove-Item Env:TEST_MONGODB_URI, Env:ML_SERVICE_URL, Env:ML_SERVICE_TOKEN

# ML tests (run from ml-service after creating .venv)
cd ..\ml-service
.\.venv\Scripts\python.exe -m pytest -q

# Production frontend build
cd ..\frontend
npm run build
```

Endpoint reference: [docs/api/API.md](docs/api/API.md). Data ownership:
[docs/database/DATABASE.md](docs/database/DATABASE.md). Test notes:
[docs/testing/TESTING.md](docs/testing/TESTING.md).

## ML dataset scope and safety

The model uses a small historical Pima women dataset (768 rows). Its performance
does not establish clinical validity, and it is not validated for other
populations. The app displays this limitation and asks the user to acknowledge
that screening is educational. Do not use the output for diagnosis, treatment,
or decisions about medication.
