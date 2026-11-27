import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

export async function predictDiabetesRisk(features) {
  let response;
  try {
    response = await fetch(`${env.ML_SERVICE_URL.replace(/\/$/, '')}/predict`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-ml-service-token': env.ML_SERVICE_TOKEN,
      },
      body: JSON.stringify({ features }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new ApiError(503, 'The screening model is unavailable. Please try again later.');
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload?.detail || 'The screening model could not process this request.';
    throw new ApiError(response.status === 503 ? 503 : 502, message);
  }

  const probability = payload?.risk_probability;
  const version = payload?.model_version;
  if (!Number.isFinite(probability) || probability < 0 || probability > 1 || typeof version !== 'string') {
    throw new ApiError(502, 'The screening service returned an invalid response.');
  }
  return { probability, version };
}
