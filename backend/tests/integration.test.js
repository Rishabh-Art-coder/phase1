import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import request from 'supertest';

const mongoUri = process.env.TEST_MONGODB_URI;
process.env.NODE_ENV = 'test';
process.env.ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';
process.env.ML_SERVICE_TOKEN = process.env.ML_SERVICE_TOKEN || 'dev-ml-service-token-change-this';
process.env.OPENAI_API_KEY = '';
process.env.GEMINI_API_KEY = '';
if (mongoUri) {
  const databaseName = new URL(mongoUri).pathname.slice(1).split('?')[0];
  if (!databaseName.startsWith('glucocare_test_')) {
    throw new Error('For safety, TEST_MONGODB_URI must target a database named glucocare_test_*. This database is dropped after the test.');
  }
  process.env.MONGODB_URI = mongoUri;
}

const { default: app } = await import('../app.js');
const { connectDB } = await import('../config/db.js');
const { Report } = await import('../models/Report.js');
const uploadDirectory = fileURLToPath(new URL('../uploads/', import.meta.url));

if (!mongoUri) {
  test('MongoDB integration workflow requires TEST_MONGODB_URI', { skip: true }, () => {});
} else {
  before(async () => {
    await connectDB();
    await mongoose.connection.db.admin().command({ ping: 1 });
  });

  after(async () => {
    if (mongoose.connection.readyState === 1) {
      const fileNames = await Report.find().distinct('storedName');
      await Promise.all(fileNames.map((fileName) =>
        fs.unlink(path.join(uploadDirectory, fileName)).catch((error) => {
          if (error.code !== 'ENOENT') throw error;
        }),
      ));
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  test('patient → doctor → consented records → real ML → admin workflow', async () => {
    const adminPassword = 'TempAdmin!Password2026';
    const patientPassword = 'Patient!Password2026';
    const doctorPassword = 'Doctor!Password2026';
    const suffix = `${Date.now()}@example.test`;
    const { User } = await import('../models/User.js');
    await User.create({
      name: 'Integration Admin',
      email: `admin-${suffix}`,
      passwordHash: await bcrypt.hash(adminPassword, 4),
      role: 'admin',
    });

    const admin = request.agent(app);
    const adminLogin = await admin.post('/api/auth/login').send({ email: `admin-${suffix}`, password: adminPassword });
    assert.equal(adminLogin.status, 200);
    const ownerIdLogin = await request(app).post('/api/auth/login').send({
      identifier: adminLogin.body.data.user.id,
      password: adminPassword,
    });
    assert.equal(ownerIdLogin.status, 200);
    assert.equal(ownerIdLogin.body.data.user.role, 'admin');
    const doctorResponse = await admin.post('/api/admin/doctors').send({
      name: 'Integration Doctor',
      email: `doctor-${suffix}`,
      password: doctorPassword,
    });
    assert.equal(doctorResponse.status, 201);
    const doctorId = doctorResponse.body.data.user.id;

    const patient = request.agent(app);
    const registration = await patient.post('/api/auth/register').send({
      name: 'Integration Patient',
      email: `patient-${suffix}`,
      password: patientPassword,
    });
    assert.equal(registration.status, 201);
    const patientId = registration.body.data.user.id;
    assert.equal(registration.body.data.user.role, 'patient');
    assert.equal(Object.hasOwn(registration.body.data.user, 'passwordHash'), false);
    assert.equal((await patient.get('/api/admin/dashboard')).status, 403);
    const guidance = await patient.get('/api/patient/guidance');
    assert.equal(guidance.status, 200);
    assert.ok(guidance.body.data.items.length > 0);

    const reading = await patient.post('/api/patient/glucose').send({
      value: 119,
      context: 'fasting',
      measuredAt: new Date().toISOString(),
      note: 'Synthetic integration fixture',
    });
    assert.equal(reading.status, 201);

    const screening = await patient.post('/api/patient/screenings').send({
      pregnancies: 2,
      glucose: 120,
      bloodPressure: 70,
      skinThickness: 20,
      insulin: 80,
      bmi: 27.5,
      diabetesPedigreeFunction: 0.4,
      age: 35,
      disclaimerAccepted: true,
    });
    assert.equal(screening.status, 201, screening.body.message);
    assert.ok(screening.body.data.screening.riskProbability >= 0);
    assert.ok(screening.body.data.screening.modelVersion.startsWith('pima-logistic-'));

    const appointment = await patient.post('/api/patient/appointments').send({
      doctorId,
      scheduledAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
      reason: 'Discuss glucose tracking',
      shareRecords: true,
    });
    assert.equal(appointment.status, 201);
    const appointmentId = appointment.body.data.appointment._id;

    const doctor = request.agent(app);
    const doctorLogin = await doctor.post('/api/auth/login').send({ email: `doctor-${suffix}`, password: doctorPassword });
    assert.equal(doctorLogin.status, 200);
    assert.equal((await doctor.get('/api/admin/dashboard')).status, 403);
    assert.equal((await doctor.get('/api/doctor/patients')).body.data.patients.length, 0);
    assert.equal((await doctor.patch(`/api/doctor/appointments/${appointmentId}`).send({ status: 'confirmed' })).status, 200);
    assert.ok((await patient.get('/api/notifications')).body.data.notifications.length > 0);
    assert.ok((await doctor.get('/api/notifications')).body.data.notifications.length > 0);
    const sharedPatients = await doctor.get('/api/doctor/patients');
    assert.equal(sharedPatients.status, 200);
    assert.equal(sharedPatients.body.data.patients[0].id, patientId);
    const records = await doctor.get(`/api/doctor/patients/${patientId}/records`);
    assert.equal(records.status, 200);
    assert.equal(records.body.data.glucose.length, 1);
    assert.equal(records.body.data.screenings.length, 1);

    const report = await patient.post('/api/patient/reports')
      .attach('report', Buffer.from('%PDF-1.4\nSynthetic test fixture\n'), {
        filename: 'synthetic-report.pdf',
        contentType: 'application/pdf',
      });
    assert.equal(report.status, 201);
    const reportId = report.body.data.report.id;
    const download = await doctor.get(`/api/doctor/patients/${patientId}/reports/${reportId}/download`);
    assert.equal(download.status, 200);
    const invalidReport = await patient.post('/api/patient/reports')
      .attach('report', Buffer.from('not a PDF'), {
        filename: 'wrong-content.pdf',
        contentType: 'application/pdf',
      });
    assert.equal(invalidReport.status, 415);

    const withdrewConsent = await patient.patch(`/api/patient/appointments/${appointmentId}/records-consent`)
      .send({ shareRecords: false });
    assert.equal(withdrewConsent.status, 200);
    assert.equal((await doctor.get(`/api/doctor/patients/${patientId}/records`)).status, 403);
    assert.equal((await doctor.get(`/api/doctor/patients/${patientId}/reports/${reportId}/download`)).status, 403);

    const assistant = await patient.post('/api/assistant').send({ message: 'General glucose question', consent: true });
    assert.equal(assistant.status, 503);
    assert.match(assistant.body.message, /not configured/i);

    const adminDashboard = await admin.get('/api/admin/dashboard');
    assert.equal(adminDashboard.status, 200);
    assert.equal(adminDashboard.body.data.patients, 1);
    const disabledDoctor = await admin.patch(`/api/admin/users/${doctorId}/status`).send({ status: 'disabled' });
    assert.equal(disabledDoctor.status, 200);
    assert.equal((await doctor.get('/api/doctor/dashboard')).status, 401);

    const deletedReport = await patient.delete(`/api/patient/reports/${reportId}`);
    assert.equal(deletedReport.status, 200);
  });
}
