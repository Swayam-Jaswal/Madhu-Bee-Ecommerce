import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';

// Maps every error to { error: { code, message, details? } } (spec §4). Never sends stack traces.
export function toErrorResponse(err) {
  if (err instanceof AppError) {
    const body = { code: err.code, message: err.message };
    if (err.details !== undefined) body.details = err.details;
    return { status: err.status, body };
  }
  if (err instanceof ZodError) {
    const details = {};
    for (const issue of err.issues) {
      const field = issue.path.length ? issue.path.join('.') : '_';
      if (!details[field]) details[field] = issue.message;
    }
    return {
      status: 400,
      body: { code: 'VALIDATION_ERROR', message: 'Please check the highlighted fields.', details },
    };
  }
  if (err instanceof mongoose.Error.VersionError)
    return {
      status: 409,
      body: {
        code: 'STALE',
        message: 'The record changed while you were editing. Reload before saving.',
      },
    };
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern ?? err.keyValue ?? {})[0] ?? 'value';
    return {
      status: 409,
      body: {
        code: field === 'variants.sku' ? 'SKU_TAKEN' : 'DUPLICATE',
        message: field === 'variants.sku' ? 'SKU already used' : 'That value is already in use.',
        details: { [field]: 'Already in use' },
      },
    };
  }
  if (err instanceof mongoose.Error.CastError) {
    return { status: 400, body: { code: 'INVALID_ID', message: 'That id is not valid.' } };
  }
  // Body-parser errors (malformed JSON, body too large) carry their own 4xx status.
  if (err?.type === 'entity.parse.failed') {
    return {
      status: 400,
      body: { code: 'VALIDATION_ERROR', message: 'The request body is not valid JSON.' },
    };
  }
  if (err?.type === 'entity.too.large') {
    return {
      status: 413,
      body: { code: 'VALIDATION_ERROR', message: 'The request body is too large.' },
    };
  }
  return {
    status: 500,
    body: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
  };
}

export function errorHandler(err, req, res, _next) {
  const { status, body } = toErrorResponse(err);
  if (status >= 500) {
    (req.log ?? console).error({ err }, 'Unhandled error');
  }
  if (res.headersSent) return res.end();
  res.status(status).json({ error: body });
}
