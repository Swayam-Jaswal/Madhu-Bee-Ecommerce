import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import * as c from './controller.js';
import * as s from './schemas.js';

/** @param {ReturnType<import('../../middleware/rateLimits.js').createRateLimits>} limits */
export function authRouter(limits) {
  const r = Router();

  r.post('/signup', limits.auth(), validate({ body: s.signupBody }), c.signup);
  r.post(
    '/complete-signup',
    limits.auth(),
    validate({ body: s.completeSignupBody }),
    c.completeSignup,
  );
  r.post(
    '/resend-verification',
    ...limits.emailLinks(),
    validate({ body: s.emailOnlyBody }),
    c.resendVerification,
  );
  r.post('/login', limits.auth(), validate({ body: s.loginBody }), c.login);
  r.post('/google', limits.auth(), validate({ body: s.googleBody }), c.google);
  r.post('/logout', c.logout);
  r.get('/me', c.me);
  r.post(
    '/forgot-password',
    ...limits.emailLinks(),
    validate({ body: s.emailOnlyBody }),
    c.forgotPassword,
  );
  r.post(
    '/reset-password',
    limits.auth(),
    validate({ body: s.resetPasswordBody }),
    c.resetPassword,
  );
  r.post('/token-info', limits.tokenInfo(), validate({ body: s.tokenInfoBody }), c.tokenInfo);
  return r;
}
