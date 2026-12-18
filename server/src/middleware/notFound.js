import { AppError } from '../utils/AppError.js';

// JSON 404 for any /api route that no router handled.
export function apiNotFound(req, _res, next) {
  next(
    new AppError(
      404,
      'NOT_FOUND',
      `No API route for ${req.method} ${req.originalUrl.split('?')[0]}`,
    ),
  );
}
