# HTTP API

Base URL: `http://localhost:5000/api`. Responses use
`{ "success": boolean, "message": string, "data": object }`. Requests use JSON
unless the report upload uses `multipart/form-data`.

Authentication is a JWT in the `HttpOnly`, `SameSite=Strict` session cookie.
The API also accepts a Bearer token for non-browser clients. Patient registration
creates only a patient role; admins are bootstrapped with `npm run create-admin`
and invite doctors from the admin dashboard. All role checks are server-side.

## Public and account

| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/health` | Public | API and MongoDB connection status |
| POST | `/auth/register` | Public, rate-limited | Create patient account |
| POST | `/auth/login` | Public, rate-limited | Sign in with email or account ID and set session cookie |
| POST | `/auth/logout` | Public | Clear session cookie |
| GET | `/auth/me` | Signed in | Return current public account |
| PATCH | `/auth/profile` | Signed in | Update account name and email |
| PUT | `/auth/password` | Signed in | Change password after verifying the current password |

## Patient

| Method | Path | Description |
|---|---|---|
| GET | `/patient/dashboard` | Recent glucose, screenings, appointments and unread count |
| GET / POST | `/patient/glucose` | List or record own glucose readings |
| DELETE | `/patient/glucose/:id` | Delete own reading |
| GET / POST | `/patient/screenings` | View history or request model-backed screening |
| GET | `/patient/doctors` | List active doctor accounts |
| GET / POST | `/patient/appointments` | List or request appointments |
| PATCH | `/patient/appointments/:id/records-consent` | Grant or withdraw doctor access to records |
| GET | `/patient/guidance` | General non-personalized education |
| GET / POST | `/patient/reports` | List reports or upload one PDF/JPEG/PNG (10 MB max) |
| GET / DELETE | `/patient/reports/:id[/download]` | Download or delete own report |

Screening body fields: `pregnancies`, `glucose`, `bloodPressure`,
`skinThickness`, `insulin`, `bmi`, `diabetesPedigreeFunction`, `age`, and
`disclaimerAccepted: true`. Values are validated by both Node and FastAPI. If
the ML service or trained artifact is unavailable, the request fails explicitly;
the API does not create a result.

## Doctor

All doctor endpoints require the doctor role. A doctor can list and update
assigned appointment requests. `GET /doctor/patients` and
`GET /doctor/patients/:patientId/records` only return patients with an accepted
or completed appointment and active record-sharing consent. Report downloads
use `/doctor/patients/:patientId/reports/:id/download` and re-check the same
authorization.

## Administrator

All admin endpoints require the admin role:

- `GET /admin/dashboard` — aggregate counts only.
- `GET /admin/users?role=patient|doctor|admin` — account list, no passwords.
- `POST /admin/doctors` — create a doctor with a temporary password.
- `PATCH /admin/users/:id/status` — enable or disable an account.
- `POST /notifications/broadcast` — send an in-app notification to active
  patients, doctors, or both. Body: `{ "audience": "patients|doctors|all",
  "title": "...", "message": "..." }`.

## Notifications and assistant

- `GET /notifications` and `PATCH /notifications/:id/read` are available to
  signed-in roles and return only the current user's notifications.
- `POST /notifications/broadcast` is admin-only and returns the recipient count.
- `POST /assistant` is patient-only and rate-limited. Body:
  `{ "message": "...", "consent": true }`. It sends only the supplied text to
  the configured provider, not the account ID. The API returns `503` if the
  server has no key for the selected `AI_PROVIDER`; it does not fabricate an
  answer. Gemini is the default and reads `GEMINI_API_KEY` and `GEMINI_MODEL`.

## Error behavior

Validation errors return `400` with field details, missing/expired authentication
returns `401`, role or consent violations return `403`, unavailable external
services return `502`/`503`, and unexpected errors return a generic `500` message.
Internal stack traces are not sent to clients.
