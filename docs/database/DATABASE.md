# MongoDB data model

Mongoose stores timestamps for these collections. The `User.passwordHash` field
is excluded from ordinary reads; API responses expose only public account fields.

| Collection | Main fields | Ownership / access |
|---|---|---|
| `users` | name, unique email, password hash, role, status | Patients self-register; admin creates doctors; admin bootstrap is CLI-only |
| `glucosereadings` | user, value, unit, context, measured time, note | Patient owns and manages readings |
| `screenings` | user, input features, model probability/band/version, disclaimer acceptance | Patient owns history; doctor reads it only with active consent |
| `appointments` | patient, doctor, time, reason, status, record-sharing consent | Patient requests; assigned doctor updates status |
| `reports` | user, original name, private stored name, MIME type, size | Patient owns report; assigned doctor reads only while consent is active |
| `notifications` | user, title, message, read time | Only the addressed user can read or update |

The ML service stores no patient details. It receives feature values for an
inference request and returns a model result. Chat questions are not persisted;
the configured AI provider receives only the explicitly consented message text.

Medical documents are stored under `backend/uploads/` for local development.
That folder must be moved to private object storage with malware scanning and
retention controls before production deployment. MongoDB stores metadata, not
the document contents.
