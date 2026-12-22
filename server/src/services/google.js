import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

let client = null;

/** Verifies a Google ID token (spec §6.4) and returns { googleId, email, name, picture }. */
export async function verifyGoogleCredential(credential) {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError(503, 'GOOGLE_NOT_CONFIGURED', 'Google sign-in is not available right now.');
  }
  client ??= new OAuth2Client(env.GOOGLE_CLIENT_ID);
  let payload;
  try {
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    throw new AppError(400, 'TOKEN_INVALID', 'Google sign-in failed. Please try again.');
  }
  if (!payload?.sub || !payload.email || payload.email_verified !== true) {
    throw new AppError(400, 'TOKEN_INVALID', 'Your Google account email is not verified.');
  }
  return {
    googleId: payload.sub,
    authoritative: payload.email.toLowerCase().endsWith('@gmail.com') || Boolean(payload.hd),
    email: payload.email.toLowerCase(),
    name: payload.name ?? '',
    picture: payload.picture ?? null,
  };
}
