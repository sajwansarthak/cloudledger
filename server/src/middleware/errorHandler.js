import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/**
 * Every error ends up here and leaves in one shape:
 *   { "error": { "message": "...", "details": [{ "field": "...", "message": "..." }] } }
 * Known errors keep their message; unexpected ones are logged and hidden behind a 500.
 */
// Express recognises error handlers by their four parameters, so `_next` must stay.
export function errorHandler(err, req, res, _next) {
  const { status, message, details } = toResponse(err);

  if (status >= 500) {
    console.error(`[${req.method} ${req.originalUrl}]`, err);
  }

  res.status(status).json({ error: details ? { message, details } : { message } });
}

function toResponse(err) {
  if (err instanceof AppError) {
    return { status: err.statusCode, message: err.message, details: err.details };
  }

  if (err instanceof ZodError) {
    return {
      status: 400,
      message: 'Validation failed',
      details: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    };
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return {
      status: 400,
      message: 'Validation failed',
      details: Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    };
  }

  if (err instanceof mongoose.Error.CastError) {
    return { status: 400, message: `Invalid value for ${err.path}` };
  }

  // Unique index violation that a service did not translate into a friendlier message.
  if (err?.code === 11000) {
    return { status: 409, message: 'A record with these details already exists' };
  }

  // Raised by express.json() for unparsable or oversized bodies.
  if (err?.type === 'entity.parse.failed') {
    return { status: 400, message: 'Request body is not valid JSON' };
  }
  if (err?.type === 'entity.too.large') {
    return { status: 413, message: 'Request body is too large' };
  }

  return {
    status: 500,
    message: config.isProd ? 'Something went wrong' : err?.message || 'Something went wrong',
  };
}

export function notFound(req, _res, next) {
  next(new AppError(404, `Route ${req.method} ${req.originalUrl} not found`));
}
