// Centralized error handler. Client ko kabhi stack trace ya internal detail nahi milti.
import { env } from '../config/env.js';

export function errorHandler(err, _req, res, _next) {
  const bodyError = err.type === 'entity.parse.failed' || err.type === 'entity.too.large';
  const known = err.isOperational === true || bodyError;
  const status = bodyError
    ? (err.type === 'entity.too.large' ? 413 : 400)
    : known ? err.statusCode : 500;
  if (!known) console.error(err);
  res.status(status).json({
    success: false,
    message: bodyError
      ? (status === 413 ? 'Request body is too large.' : 'Request body must contain valid JSON.')
      : known ? err.message : 'Something went wrong. Please try again later.',
    ...(known && err.details ? { details: err.details } : {}),
    ...(env.NODE_ENV === 'development' && !known ? { debug: err.message } : {}),
  });
}
