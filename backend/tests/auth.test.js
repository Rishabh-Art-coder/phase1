import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NODE_ENV = 'test';
const { default: app } = await import('../app.js');

test('protected patient endpoints require an authenticated session', async () => {
  const response = await request(app).get('/api/patient/dashboard');
  assert.equal(response.status, 401);
  assert.equal(response.body.success, false);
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
