import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

function originOf(value) {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

// CSRF defence with the SameSite=Lax cookie (spec §7): state-changing /api requests must come
// from APP_URL. /api/webhooks/* is exempt (verified by signature).
export function originCheck(req, _res, next) {
  if (SAFE.has(req.method) || req.path.startsWith('/webhooks/')) return next();
  const origin = req.get('origin') ?? (req.get('referer') ? originOf(req.get('referer')) : null);
  if (origin && origin === env.APP_ORIGIN) return next();
  next(new AppError(403, 'BAD_ORIGIN', 'This request came from an unexpected origin.'));
}
