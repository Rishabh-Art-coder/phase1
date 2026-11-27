import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.AI_PROVIDER = 'gemini';
process.env.GEMINI_API_KEY = 'unit-test-gemini-key';
process.env.GEMINI_MODEL = 'gemini-test-model';

const { env } = await import('../config/env.js');
const { askAssistant } = await import('../controllers/assistant.controller.js');

function responseStub() {
  return {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('Gemini requests keep the API key in a header and return the generated answer', async (t) => {
  const originalFetch = globalThis.fetch;
  let requestUrl;
  let requestOptions;
  globalThis.fetch = async (url, options) => {
    requestUrl = url;
    requestOptions = options;
    return {
      ok: true,
      async json() {
        return { candidates: [{ content: { parts: [{ text: 'Namaste! General information only.' }] } }] };
      },
    };
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const response = responseStub();
  await askAssistant({ body: { message: 'Namaste', consent: true } }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.answer, 'Namaste! General information only.');
  assert.equal(requestUrl, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-test-model:generateContent');
  assert.equal(new URL(requestUrl).search, '');
  assert.equal(requestOptions.headers['x-goog-api-key'], 'unit-test-gemini-key');
  const requestBody = JSON.parse(requestOptions.body);
  assert.equal(requestBody.contents[0].parts[0].text, 'Namaste');
  assert.match(requestBody.systemInstruction.parts[0].text, /not a doctor/i);
});

test('Gemini is unavailable when its key is missing', async () => {
  const previousKey = env.GEMINI_API_KEY;
  env.GEMINI_API_KEY = '';
  try {
    await assert.rejects(
      askAssistant({ body: { message: 'Hello', consent: true } }, responseStub()),
      (error) => error.statusCode === 503 && /GEMINI_API_KEY/.test(error.message),
    );
  } finally {
    env.GEMINI_API_KEY = previousKey;
  }
});

test('Gemini quota and provider failures return a safe service error', async (t) => {
  const originalFetch = globalThis.fetch;
  const originalError = console.error;
  let loggedArguments;
  globalThis.fetch = async () => ({
    ok: false,
    status: 429,
    async json() {
      return { error: { status: 'RESOURCE_EXHAUSTED', message: 'private provider detail' } };
    },
  });
  console.error = (...args) => { loggedArguments = args; };
  t.after(() => {
    globalThis.fetch = originalFetch;
    console.error = originalError;
  });

  await assert.rejects(
    askAssistant({ body: { message: 'Hello', consent: true } }, responseStub()),
    (error) => error.statusCode === 503 && /quota/i.test(error.message),
  );
  assert.deepEqual(loggedArguments, ['Gemini request failed:', 429, 'RESOURCE_EXHAUSTED']);
});
