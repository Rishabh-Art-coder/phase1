import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { loginSchema } from '../validators/schemas.js';

process.env.NODE_ENV = 'test';
const { default: app } = await import('../app.js');

test('login accepts account IDs and remains compatible with email credentials', () => {
  const password = 'secure-password';
  const accountId = '507f1f77bcf86cd799439011';
  assert.deepEqual(loginSchema.parse({ identifier: accountId, password }), { identifier: accountId, password });
  assert.deepEqual(loginSchema.parse({ email: 'owner@example.test', password }), {
    identifier: 'owner@example.test',
    password,
  });
  assert.throws(() => loginSchema.parse({ identifier: 'owner', password }));
});

test('protected patient endpoints require an authenticated session', async () => {
  const response = await request(app).get('/api/patient/dashboard');
  assert.equal(response.status, 401);
  assert.equal(response.body.success, false);
});

test('profile, password, and notification broadcast endpoints require authentication', async () => {
  const profile = await request(app).patch('/api/auth/profile').send({ name: 'Test User', email: 'test@example.com' });
  const password = await request(app).put('/api/auth/password').send({ currentPassword: 'old-password', newPassword: 'new-password-123' });
  const broadcast = await request(app).post('/api/notifications/broadcast').send({
    audience: 'all',
    title: 'Service update',
    message: 'A new service update is available.',
  });

  assert.equal(profile.status, 401);
  assert.equal(password.status, 401);
  assert.equal(broadcast.status, 401);
});

test('registration rejects malformed input before database access', async () => {
  const response = await request(app).post('/api/auth/register').send({
    name: 'A',
    email: 'not-an-email',
    password: 'short',
  });
  assert.equal(response.status, 400);
  assert.equal(response.body.success, false);
  assert.ok(response.body.details.length >= 3);
});

test('malformed JSON receives a client error instead of an internal error', async () => {
  const response = await request(app)
    .post('/api/auth/register')
    .set('content-type', 'application/json')
    .send('{"email":');
  assert.equal(response.status, 400);
  assert.equal(response.body.message, 'Request body must contain valid JSON.');
});
