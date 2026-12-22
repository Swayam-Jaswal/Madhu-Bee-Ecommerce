import mongoose from 'mongoose';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import { env } from '../config/env.js';
import { THIRTY_DAYS_MS, THIRTY_DAYS_SECONDS } from '../config/constants.js';

export const SESSION_COOKIE = 'mb.sid';

// Server sessions in Atlas (spec §6.1). Mounted on /api only.
export function createSessionMiddleware() {
  return session({
    name: SESSION_COOKIE,
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: { httpOnly: true, secure: env.isProd, sameSite: 'lax', maxAge: THIRTY_DAYS_MS },
    store: MongoStore.create({
      client: mongoose.connection.getClient(),
      dbName: mongoose.connection.name,
      collectionName: 'sessions',
      stringify: false, // lets us delete one user's sessions with a query
      touchAfter: 24 * 3600,
      ttl: THIRTY_DAYS_SECONDS,
    }),
  });
}

const sessions = () => mongoose.connection.collection('sessions');

/** Log in: new session id (prevents fixation), bind the login to the current role. */
export async function logIn(req, user) {
  await new Promise((resolve, reject) =>
    req.session.regenerate((err) => (err ? reject(err) : resolve())),
  );
  req.session.userId = String(user._id);
  req.session.loginRole = user.role;
  await new Promise((resolve, reject) =>
    req.session.save((err) => (err ? reject(err) : resolve())),
  );
}

/** Log out the current session and clear the cookie. */
export async function logOut(req, res) {
  if (req.session) {
    await new Promise((resolve) => req.session.destroy(() => resolve()));
  }
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: 'lax',
    path: '/',
  });
}

/** "Sign out everywhere", optionally keeping one session (spec §6.1). */
export async function signOutEverywhere(userId, { exceptSessionId } = {}) {
  const filter = { 'session.userId': String(userId) };
  if (exceptSessionId) filter._id = { $ne: exceptSessionId };
  await sessions().deleteMany(filter);
}
