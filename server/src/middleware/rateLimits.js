import { rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';

// express-rate-limit with the in-memory store (spec §7). createRateLimits() makes a fresh set
// per app instance (each test app starts with empty counters). Each call such as limits.auth()
// returns a new limiter, so every route keeps its own counter (10 logins per 15 min, not 10
// requests across login, sign-up and reset combined).

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

function limiter({ windowMs, limit, keyGenerator, skip }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    ...(keyGenerator ? { keyGenerator } : {}),
    ...(skip ? { skip } : {}),
    handler(_req, _res, next) {
      next(
        new AppError(429, 'RATE_LIMITED', 'Too many attempts. Please try again in a few minutes.'),
      );
    },
  });
}

const emailKey = (req) =>
  `email:${String(req.body?.email ?? '')
    .trim()
    .toLowerCase()}`;
const noEmail = (req) => typeof req.body?.email !== 'string' || !req.body.email.trim();

export function createRateLimits() {
  return {
    quote: limiter({ windowMs: MINUTE, limit: 60 }),
    contact: [
      limiter({ windowMs: HOUR, limit: 5 }),
      limiter({ windowMs: HOUR, limit: 5, keyGenerator: emailKey, skip: noEmail }),
    ],
    order: limiter({ windowMs: HOUR, limit: 20, keyGenerator: (req) => String(req.user._id) }),
    api: limiter({ windowMs: MINUTE, limit: 300 }), // safety net for everything under /api
    auth: () => limiter({ windowMs: 15 * MINUTE, limit: 10 }),
    emailLinks: () => [
      limiter({ windowMs: HOUR, limit: 5 }),
      limiter({ windowMs: HOUR, limit: 3, keyGenerator: emailKey, skip: noEmail }),
    ],
    tokenInfo: () => limiter({ windowMs: 15 * MINUTE, limit: 30 }),
  };
}
