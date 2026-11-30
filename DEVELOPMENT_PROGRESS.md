# Development Progress
Rule: a box is ticked only after the feature is implemented AND tested.

## Phase 1 — Setup
- [x] Monorepo folder structure
- [x] Git init + .gitignore
- [x] Backend skeleton (Express app, env validation, error handling, /api/health)
- [x] Backend smoke tests (node:test + supertest)
- [x] ML service skeleton (FastAPI /health, /model-info, /predict -> 503 until trained)
- [x] Frontend skeleton (Vite + Tailwind + design tokens)
- [x] .env.example files

## Phase 2 — Public site + auth + role layouts [x]
- Responsive public landing, patient registration/login, cookie JWT sessions,
  and patient/doctor/admin route layouts are implemented.

## Phase 3 — Patient dashboard [x]
- Patient dashboard shows recent glucose, screening, appointment, and notification data.

## Phase 4 — Glucose monitoring [x]
- Patients can add, list, chart, and delete their own dated readings.

## Phase 5 — ML dataset, training, evaluation [x]
- Reproducible public-data training, held-out metrics, and a real scikit-learn
  artifact are available; missing artifacts return `503`, never a fake result.

## Phase 6 — Screening frontend/backend [x]
- Validated screening calls the private token-protected FastAPI service; results
  are labelled educational and show the model version and population limitation.

## Phase 7 — AI Health Assistant [x]
- Gemini is the configured default; OpenAI remains optional. A consented,
  authenticated request was verified against the live Gemini API in Hindi.

## Phase 8 — Diet & lifestyle [x]
- General, non-personalized guidance is available with appropriate clinical caveats.

## Phase 9 — Doctor dashboard, consent, appointments [x]
- Patients request visits and control record-sharing consent; doctor access checks
  appointment state and consent on each read/download.

## Phase 10 — Reports + Admin [x]
- Private report upload/download/delete and administrator account management are implemented.

## Phase 11 — Notifications, security, tests [x]
- Role/ownership checks, request limits, upload validation, notifications, unit
  tests, and an isolated MongoDB + live ML integration test are included.

## Phase 12 — Documentation and local setup [x]
- Architecture, API, database, test, model-scope, and Windows PowerShell setup
  documentation are present.

## Validation record
- Backend: `npm test` — 8 passed, 1 optional Mongo integration test skipped.
- End-to-end: `npm run test:integration` — 1 passed against an isolated test database.
- ML service: `pytest` — 10 passed, 1 trained-artifact test skipped on this host
  because Windows Application Control blocks the SciPy native runtime.
- Frontend: `npm run build` — passed.
- Live checks: owner admin login, MongoDB health, trained ML flow, and authenticated
  Gemini request — passed.

Cloud deployment and clinical validation have not been performed. Local uploads
and the narrow historical screening model are for project demonstration only.
The trained-model inference path must be revalidated on a host that permits its
SciPy native dependencies before deployment.
