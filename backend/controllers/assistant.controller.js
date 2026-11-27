import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/apiResponse.js';
import { assistantSchema, parseBody } from '../validators/schemas.js';

const SYSTEM_INSTRUCTION = 'You are an educational health information assistant. Reply in the language the user uses (Hindi or English). Do not diagnose, prescribe, or claim to replace a clinician. Encourage urgent care for emergency symptoms. Give general, evidence-aware information and state uncertainty. You are not a doctor.';

async function callGemini(message) {
  const key = env.GEMINI_API_KEY;
  if (!key) {
    throw new ApiError(503, 'Gemini AI is not configured. Set GEMINI_API_KEY in backend/.env and restart the backend.');
  }
  const model = encodeURIComponent(env.GEMINI_MODEL);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const options = {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-goog-api-key': key,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents: [{ role: 'user', parts: [{ text: message }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 500 },
    }),
  };
  let response;
  let payload;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(15000),
      });
    } catch (error) {
      console.error('Gemini network request failed:', error.name, error.cause?.code || error.code || 'unknown');
      if (attempt === 1) {
        throw new ApiError(503, 'Gemini AI is currently unavailable. Please try again later.');
      }
      await new Promise((resolve) => setTimeout(resolve, 400));
      continue;
    }
    payload = await response.json().catch(() => null);
    if (response.status !== 503 || attempt === 1) break;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  if (!response.ok) {
    const providerCode = payload?.error?.status || payload?.error?.code || 'unknown';
    console.error('Gemini request failed:', response.status, providerCode);
    throw new ApiError(response.status === 429 || response.status >= 500 ? 503 : 502,
      'Gemini could not complete this request. Check the API key, enabled model, and Google AI Studio quota.');
  }

  const answer = payload?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text)
    .filter((text) => typeof text === 'string')
    .join('')
    .trim();
  if (!answer) {
    throw new ApiError(502, 'Gemini returned no answer. Try rephrasing the question.');
  }
  return answer;
}

async function callOpenAI(message) {
  const key = env.OPENAI_API_KEY;
  if (!key) {
    throw new ApiError(503, 'OpenAI is not configured. Set OPENAI_API_KEY in backend/.env.');
  }
  let response;
  try {
    response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: env.OPENAI_MODEL,
        messages: [
          { role: 'system', content: SYSTEM_INSTRUCTION },
          { role: 'user', content: message },
        ],
        temperature: 0.3,
        max_tokens: 500,
      }),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new ApiError(503, 'OpenAI is currently unavailable. Please try again later.');
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    console.error('OpenAI request failed:', response.status, payload?.error?.code ?? 'unknown');
    throw new ApiError(response.status === 429 || response.status >= 500 ? 503 : 502,
      'OpenAI could not complete this request. Check the API key, model access, and quota.');
  }
  const answer = payload?.choices?.[0]?.message?.content;
  if (typeof answer !== 'string' || !answer.trim()) {
    throw new ApiError(502, 'OpenAI returned no answer. Try rephrasing the question.');
  }
  return answer.trim();
}

export async function askAssistant(req, res) {
  const { message } = parseBody(assistantSchema, req.body);
  const answer = env.AI_PROVIDER === 'gemini'
    ? await callGemini(message)
    : await callOpenAI(message);
  return ok(res, { answer });
}
