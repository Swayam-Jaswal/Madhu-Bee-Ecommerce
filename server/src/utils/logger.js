import pino from 'pino';
import { env } from '../config/env.js';

// Paths whose values never reach the logs (spec §4, §7).
export const REDACT_PATHS = [
  'req.headers.cookie',
  'req.headers.authorization',
  'req.headers["x-razorpay-signature"]',
  'res.headers["set-cookie"]',
  '*.password',
  '*.currentPassword',
  '*.newPassword',
  '*.passwordHash',
  '*.token',
  '*.credential',
  '*.secret',
  '*.signature',
  '*.razorpay_signature',
  '*.emailVerifyTokenHash',
  '*.passwordResetTokenHash',
  'err.config.headers',
];

// Exclude query strings (including verification tokens), Referer, cookies and request bodies.
export function requestLog({ id, method, url }) {
  return { id, method, path: url?.split('?')[0] };
}

const usePretty = env.NODE_ENV === 'development';

export const logger = pino({
  level: env.isTest ? 'silent' : env.LOG_LEVEL,
  redact: { paths: REDACT_PATHS, censor: '[redacted]' },
  base: { service: 'madhu-bee' },
  ...(usePretty
    ? {
        transport: {
          target: 'pino-pretty',
          options: { colorize: true, ignore: 'pid,hostname,service' },
        },
      }
    : {}),
});
