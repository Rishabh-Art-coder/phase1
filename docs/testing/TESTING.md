# Testing and verification

## Automated checks

```powershell
cd backend
npm test

# Start the trained ML service in another terminal, then use a disposable
# database named glucocare_test_* (the integration test drops it after running).
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017/glucocare_test_$(Get-Date -Format 'yyyyMMddHHmmss')"
$env:ML_SERVICE_URL = "http://127.0.0.1:8000"
$env:ML_SERVICE_TOKEN = "dev-ml-service-token-change-this"
npm run test:integration
Remove-Item Env:TEST_MONGODB_URI, Env:ML_SERVICE_URL, Env:ML_SERVICE_TOKEN

cd ..\ml-service
.\.venv\Scripts\python.exe -m pytest -q

cd ..\frontend
npm run build
```

Backend tests cover the health response, safe 404 behavior, required
authentication, and invalid registration input. ML tests cover model status,
input validation, the internal service token, explicit no-model behavior, and
inference when a locally trained artifact exists. The optional full integration
test exercises MongoDB persistence, role authorization, glucose tracking,
screening through the live ML service, appointments/consent revocation, reports,
notifications, and account management. The frontend is verified with the
production Vite build.

## Manual end-to-end check

1. Start MongoDB, configure `backend/.env`, and create the initial admin.
2. Train the model; start FastAPI and verify `/health` and `/model-info`.
3. Start Express and verify `/api/health` reports `db: connected`.
4. Start Vite, register a patient, log glucose, and confirm the saved reading
   appears in the chart.
5. Submit all measured screening fields and confirm the returned model version
   appears in screening history. With the ML service stopped, confirm the UI
   displays an explicit unavailable error and does not create a prediction.
6. As admin, create a doctor. Request an appointment as a patient and choose
   whether to share records; confirm as doctor and verify records are inaccessible
   until consent is active. Withdraw consent and verify access is denied.
7. Upload/download/delete a report. Verify a non-owner cannot access it.
8. Configure a server-side Gemini key (`AI_PROVIDER=gemini`) to exercise
   assistant requests; verify
   missing key returns an explicit unavailable message.

Mongo-backed manual checks require a user-provided local MongoDB or Atlas
connection. Do not use real patient information during project testing.
