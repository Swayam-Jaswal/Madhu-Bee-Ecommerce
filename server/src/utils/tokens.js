import crypto from 'node:crypto';

export const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

/** A random token for email links. Only its hash is stored (spec §6.2). */
export function createToken(ttlMs) {
  const token = crypto.randomBytes(32).toString('hex');
  return { token, hash: sha256(token), expiresAt: new Date(Date.now() + ttlMs) };
}

/** Constant-time comparison of two strings (false when lengths differ). */
export function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}
