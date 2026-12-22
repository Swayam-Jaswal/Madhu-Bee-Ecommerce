import mongoose from 'mongoose';
import { env } from '../../config/env.js';
import { User } from '../../models/User.js';
import { AppError } from '../../utils/AppError.js';
import { createToken, sha256 } from '../../utils/tokens.js';
import { hashPassword, verifyPassword } from '../../utils/passwords.js';
import { logger } from '../../utils/logger.js';
import { sendEmail } from '../../services/email/send.js';
import { confirmEmail, resetPassword } from '../../services/email/templates/auth.js';
import { verifyGoogleCredential } from '../../services/google.js';

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

const blocked = () =>
  new AppError(403, 'ACCOUNT_BLOCKED', 'Your account has been blocked. Please contact us.');
const tokenInvalid = () =>
  new AppError(400, 'TOKEN_INVALID', 'This link has expired or was already used.');

async function deliver(build, to, context) {
  try {
    const message = await build();
    await sendEmail({ to, ...message });
  } catch (err) {
    logger.error({ context, code: err.code }, 'Email could not be sent');
    throw new AppError(502, 'EMAIL_SEND_FAILED', "We couldn't send the email. Please try again.");
  }
}

// Responses for recovery and resend must not reveal whether a provider tried to send.
// Resend runs after token creation. Console transport is synchronous for local use.
async function privateDelivery(promise) {
  const handled = promise.catch(() => {}); // deliver already logs failures
  if (env.EMAIL_TRANSPORT === 'console') await handled;
}

async function sendVerification(user, resend = false) {
  const t = createToken(DAY);
  await User.updateOne(
    { _id: user._id },
    { $set: { emailVerifyTokenHash: t.hash, emailVerifyExpiresAt: t.expiresAt } },
  );
  const link = `${env.APP_URL}/complete-signup?token=${t.token}`;
  const sending = deliver(
    () => confirmEmail({ name: user.name, link }),
    user.email,
    'confirm-email',
  );
  return resend ? privateDelivery(sending) : sending;
}

/** POST /api/auth/signup — email first, the password comes after confirming (spec §6.2). */
export async function startSignup({ name, email }) {
  const existing = await User.findOne(
    { email },
    'name email emailVerified passwordHash googleId isBlocked deletedAt',
  ).lean();
  if (existing?.isBlocked || existing?.deletedAt) throw blocked();
  if (existing?.emailVerified) {
    if (!existing.passwordHash && existing.googleId) {
      throw new AppError(409, 'USE_GOOGLE', 'This email uses Google sign-in.');
    }
    throw new AppError(
      409,
      'EMAIL_TAKEN',
      'An account with this email already exists — log in instead.',
    );
  }
  let user;
  if (existing) {
    await User.updateOne({ _id: existing._id }, { $set: { name } });
    user = { ...existing, name };
  } else {
    try {
      user = (await User.create({ name, email })).toObject();
    } catch (err) {
      if (err?.code !== 11000) throw err; // a parallel sign-up created it: reuse that record
      user = await User.findOne({ email }, 'name email').lean();
    }
  }
  await sendVerification(user);
}

/** POST /api/auth/resend-verification — always the same answer (spec §6.2). */
export async function resendVerification({ email }) {
  const user = await User.findOne(
    { email, emailVerified: false, isBlocked: false, deletedAt: null },
    'name email',
  ).lean();
  if (user) await sendVerification(user, true);
}

/** POST /api/auth/complete-signup → the verified user (caller logs them in). */
export async function completeSignup({ token, password }) {
  const passwordHash = await hashPassword(password);
  const user = await User.findOneAndUpdate(
    {
      emailVerifyTokenHash: sha256(token),
      emailVerifyExpiresAt: mongoose.trusted({ $gt: new Date() }),
      deletedAt: null,
    },
    {
      $set: {
        passwordHash,
        emailVerified: true,
        emailVerifyTokenHash: null,
        emailVerifyExpiresAt: null,
        lastLoginAt: new Date(),
      },
    },
    { returnDocument: 'after', projection: '-emailVerifyTokenHash -passwordResetTokenHash' },
  ).lean();
  if (!user) throw tokenInvalid();
  if (user.isBlocked) throw blocked();
  return user;
}

/** POST /api/auth/login (spec §6.3). */
export async function login({ email, password }) {
  const user = await User.findOne({ email, deletedAt: null }).lean();
  if (!user) {
    await verifyPassword(password, null); // same timing as a real check
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Wrong email or password.');
  }
  if (!user.emailVerified) {
    throw new AppError(
      403,
      'SIGNUP_INCOMPLETE',
      'Finish creating your account — we’ve emailed you a link.',
    );
  }
  if (!user.passwordHash)
    throw new AppError(400, 'USE_GOOGLE', 'This account uses Google sign-in.');
  if (!(await verifyPassword(password, user.passwordHash))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Wrong email or password.');
  }
  if (user.isBlocked) throw blocked();
  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });
  return user;
}

/** POST /api/auth/google (spec §6.4). */
export async function googleSignIn({ credential }, retry = true) {
  const g = await verifyGoogleCredential(credential);
  const now = new Date();

  // 1. Known Google account.
  let user = await User.findOne({ googleId: g.googleId }).lean();
  if (user) {
    if (user.isBlocked || user.deletedAt) throw blocked(); // PROGRESS.md decision 4
    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: now } });
    return user;
  }

  // A verified third-party email can change ownership outside Google's control.
  if (!g.authoritative)
    throw new AppError(
      403,
      'EMAIL_SIGN_IN_REQUIRED',
      'Please use email sign-up or sign in with your password for this address.',
    );
  // 2. Existing account with this email: link Google to it.
  user = await User.findOne({ email: g.email, deletedAt: null }).lean();
  if (user) {
    if (user.isBlocked) throw blocked();
    const set = {
      googleId: g.googleId,
      emailVerified: true,
      emailVerifyTokenHash: null,
      emailVerifyExpiresAt: null,
      lastLoginAt: now,
    };
    if (!user.avatarUrl && g.picture) set.avatarUrl = g.picture;
    const linked = await User.findOneAndUpdate(
      { _id: user._id, email: g.email, googleId: null, deletedAt: null, isBlocked: false },
      { $set: set },
      { returnDocument: 'after' },
    ).lean();
    if (!linked)
      throw new AppError(
        403,
        'EMAIL_SIGN_IN_REQUIRED',
        'Sign in with the original Google account or your password.',
      );
    return linked;
  }

  // 3. New account.
  let displayName = g.name.trim().slice(0, 60);
  if (displayName.length < 2) displayName = g.email.split('@')[0].slice(0, 60).padEnd(2, '_');
  try {
    const created = await User.create({
      name: displayName,
      email: g.email,
      googleId: g.googleId,
      avatarUrl: g.picture,
      emailVerified: true,
      lastLoginAt: now,
    });
    return created.toObject();
  } catch (err) {
    if (err?.code !== 11000 || !retry) throw err;
    return googleSignIn({ credential }, false); // created by a parallel request: retry once through step 1/2
  }
}

/** POST /api/auth/forgot-password — the same answer whether or not the account exists (spec §6.3). */
export async function forgotPassword({ email }) {
  const user = await User.findOne(
    { email, deletedAt: null, isBlocked: false },
    'name email',
  ).lean();
  if (!user) return;
  const t = createToken(HOUR);
  await User.updateOne(
    { _id: user._id },
    { $set: { passwordResetTokenHash: t.hash, passwordResetExpiresAt: t.expiresAt } },
  );
  const link = `${env.APP_URL}/reset-password?token=${t.token}`;
  await privateDelivery(
    deliver(() => resetPassword({ name: user.name, link }), user.email, 'reset-password'),
  );
}

/** POST /api/auth/reset-password → the user (caller signs out everywhere and logs in). */
export async function resetPasswordWithToken({ token, password }) {
  const passwordHash = await hashPassword(password);
  const user = await User.findOneAndUpdate(
    {
      passwordResetTokenHash: sha256(token),
      passwordResetExpiresAt: mongoose.trusted({ $gt: new Date() }),
      deletedAt: null,
    },
    {
      $set: {
        passwordHash,
        emailVerified: true,
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        emailVerifyTokenHash: null,
        emailVerifyExpiresAt: null,
        lastLoginAt: new Date(),
      },
    },
    { returnDocument: 'after' },
  ).lean();
  if (!user) throw tokenInvalid();
  if (user.isBlocked) throw blocked();
  return user;
}

/**
 * POST /api/auth/token-info: the email a sign-up or reset link belongs to, so the page can show
 * "For ananya@example.com" and the expired state on load (designs). Not in the spec; see PROGRESS.md.
 */
export async function tokenInfo({ token, purpose }) {
  const now = mongoose.trusted({ $gt: new Date() });
  const filter =
    purpose === 'signup'
      ? { emailVerifyTokenHash: sha256(token), emailVerifyExpiresAt: now }
      : { passwordResetTokenHash: sha256(token), passwordResetExpiresAt: now };
  const user = await User.findOne({ ...filter, deletedAt: null, isBlocked: false }, 'email').lean();
  if (!user) throw tokenInvalid();
  return { email: user.email };
}
