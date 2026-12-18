import request from 'supertest';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { hashPassword } from '../src/utils/passwords.js';
import { outbox } from '../src/services/email/send.js';

/** A cookie-keeping client that sends the app's Origin (state-changing requests need it). */
export function client(app = createApp()) {
  return request.agent(app).set('Origin', env.APP_ORIGIN);
}

export const PASSWORD = 'correct horse battery';

/** A verified user with a password (fast to create: hashes once per file). */
let cachedHash;
export async function createUser(overrides = {}) {
  cachedHash ??= await hashPassword(PASSWORD);
  return User.create({
    name: 'Ananya Sharma',
    email: `user${Math.random().toString(36).slice(2, 10)}@example.com`,
    passwordHash: cachedHash,
    emailVerified: true,
    ...overrides,
  });
}

export async function loggedInClient(user, app) {
  const c = client(app);
  const res = await c.post('/api/auth/login').send({ email: user.email, password: PASSWORD });
  if (res.status !== 200)
    throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return c;
}

/** The token from the newest email link sent to `to`. */
export function lastToken(to) {
  const mail = [...outbox].reverse().find((m) => m.to === to);
  const match = mail?.text.match(/token=([a-f0-9]{64})/);
  return match?.[1] ?? null;
}
