import { toUserDto } from '../../models/User.js';
import { loadSessionUser } from '../../middleware/requireAuth.js';
import { logIn, logOut, signOutEverywhere } from '../../middleware/session.js';
import * as auth from './service.js';

const CHECK_EMAIL = 'Check your email to finish creating your account';

export async function signup(req, res) {
  await auth.startSignup(req.valid.body);
  res.status(201).json({ message: CHECK_EMAIL });
}

export async function resendVerification(req, res) {
  await auth.resendVerification(req.valid.body);
  res.json({ message: 'If that account still needs confirming, we’ve sent a new link.' });
}

export async function completeSignup(req, res) {
  const user = await auth.completeSignup(req.valid.body);
  await logIn(req, user._id);
  res.json({ user: toUserDto(user) });
}

export async function login(req, res) {
  const user = await auth.login(req.valid.body);
  await logIn(req, user._id);
  res.json({ user: toUserDto(user) });
}

export async function google(req, res) {
  const user = await auth.googleSignIn(req.valid.body);
  await logIn(req, user._id);
  res.json({ user: toUserDto(user) });
}

export async function logout(req, res) {
  await logOut(req, res);
  res.status(204).end();
}

export async function me(req, res) {
  const user = await loadSessionUser(req, res);
  res.set('Cache-Control', 'no-store');
  res.json({ user: user ? toUserDto(user) : null });
}

export async function forgotPassword(req, res) {
  await auth.forgotPassword(req.valid.body);
  res.json({
    message: 'If an account exists for that email, we’ve sent a reset link. It expires in 1 hour.',
  });
}

export async function resetPassword(req, res) {
  const user = await auth.resetPasswordWithToken(req.valid.body);
  await signOutEverywhere(user._id);
  await logIn(req, user._id);
  res.json({ user: toUserDto(user) });
}

export async function tokenInfo(req, res) {
  res.set('Cache-Control', 'no-store');
  res.json(await auth.tokenInfo(req.valid.body));
}
