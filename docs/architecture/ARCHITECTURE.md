# GlucoCare AI — Architecture

GlucoCare AI is a role-based diabetes health-management application. The browser
talks only to the Node.js API. The API owns authentication, authorization,
validation, persistence, and calls to the AI and ML services. The Python service
does not store patient records.

> **Project scope:** This repository implements account roles, glucose history,
> screening, appointment consent, report storage, notifications, and an optional
> AI assistant. The screening model is a research prototype for a narrow
> historical cohort, not a medical diagnosis or clinically validated product.

## Service architecture

```text
Patient / Doctor / Admin browser
        │ HTTPS; React UI, no secrets
        ▼
Node.js + Express API
  ├── JWT authentication, role/ownership/consent checks
  ├── request validation and rate limiting
  ├── MongoDB via Mongoose
  ├── internal HTTP ───────────────► Python FastAPI + scikit-learn
  └── server-side provider call ───► Google Gemini (default) or OpenAI
```

| Service | Technology | Local address | Responsibility |
|---|---|---|---|
| Frontend | React, Vite, Tailwind CSS | `http://localhost:5173` | Responsive patient, doctor, and admin experiences; calls only the API |
| Backend | Node.js, Express, Mongoose | `http://localhost:5000` | JWT/RBAC, validation, business rules, MongoDB access, and AI/ML orchestration |
| ML service | Python, FastAPI, scikit-learn | `http://localhost:8000` | Train/evaluate the public-data model and serve token-protected inference; no patient persistence |
| Database | MongoDB | configured by `MONGODB_URI` | Accounts, glucose records, screenings, report metadata, appointments, and notifications |
| AI provider | Google Gemini / OpenAI (server-side) | external | Bilingual health-assistant responses; API key stays in the backend environment |

## Trust boundaries and data flows

- **Regular API request:** browser → Express authentication/authorization and
  validation → MongoDB → Express → browser.
- **Risk screening:** browser → authenticated Express endpoint → FastAPI
  `/predict` → Express stores the result and screening metadata → browser.
  The result is educational screening, not a medical diagnosis.
- **AI assistant:** browser → authenticated Express endpoint → consent and
  input checks → provider request containing only the submitted message (the
  account ID is not attached) → Express returns the response. The UI warns users
  not to include personal identifiers. Provider credentials are never sent to
  the browser.
- **Reports:** browser → authenticated Express upload endpoint → file validation
  and storage; MongoDB stores metadata and ownership, not the file contents.
- **Doctor access:** each record/report read verifies an accepted or completed
  appointment and active, revocable patient consent. Admin routes are
  role-limited and expose account-management data, not patient health details.

## Backend layering

```text
routes → middleware (auth, roles, validation) → controllers
       → services (AI, ML, notifications) → models → MongoDB
```

Keep HTTP concerns in routes/controllers, business rules in services, and
database access in models. The frontend must not call MongoDB, the ML service,
or the AI provider directly.

## Repository structure

```text
phase1/
├── backend/
│   ├── config/                 # environment validation and MongoDB connection
│   ├── controllers/            # auth, patient, doctor, admin, report, AI handlers
│   ├── middleware/             # JWT auth, role checks, errors
│   ├── models/                 # Mongoose schemas
│   ├── routes/                 # role-specific API route modules
│   ├── scripts/                # owner-admin bootstrap
│   ├── services/ml/            # private FastAPI client
│   ├── tests/                  # Node test runner + Supertest
│   ├── uploads/                # local development uploads; not for production
│   ├── utils/                  # API response and error helpers
│   ├── validators/             # request schemas and ObjectId validation
│   ├── app.js                  # Express app without listening side effects
│   └── server.js               # database connection and HTTP listener
├── frontend/
│   ├── public/
│   └── src/
│       ├── components/         # shared UI, forms, charts, layouts, chatbot
│       ├── features/           # feature-specific UI and state
│       ├── pages/              # public, auth, and notification pages
│       ├── services/           # centralized API client
│       ├── features/           # patient, doctor, admin, authentication
│       ├── App.jsx
│       └── index.css
├── ml-service/
│   ├── datasets/               # approved training data (not committed)
│   ├── evaluation/             # evaluation reports and metrics
│   ├── models/                 # trained artifacts (not committed)
│   ├── notebooks/              # exploratory work
│   ├── prediction/             # inference code
│   ├── preprocessing/          # feature preparation
│   ├── tests/                  # FastAPI tests
│   ├── training/               # reproducible training pipeline
│   ├── main.py                 # FastAPI health/model/prediction routes
│   └── requirements.txt
└── docs/
    ├── api/
    ├── architecture/
    ├── database/
    ├── diagrams/
    ├── project-report/
    └── testing/
```
