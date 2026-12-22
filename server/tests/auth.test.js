import { beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { User } from '../src/models/User.js';
import * as mail from '../src/services/email/send.js';
import { outbox } from '../src/services/email/send.js';
import { client, createUser, lastToken, loggedInClient, PASSWORD } from './helpers.js';

vi.mock('../src/services/google.js', () => ({ verifyGoogleCredential: vi.fn() }));
const { verifyGoogleCredential } = await import('../src/services/google.js');

const sessions = () => mongoose.connection.collection('sessions');

beforeEach(() => {
  outbox.length = 0;
});

describe('email sign-up (email first, then password)', () => {
  it('sign-up → complete-signup → logged in', async () => {
    const c = client();
    const email = 'new.person@example.com';

    const start = await c
      .post('/api/auth/signup')
      .send({ name: 'New Person', email: 'New.Person@Example.com ' });
    expect(start.status).toBe(201);
    expect(start.body).toEqual({ message: 'Check your email to finish creating your account' });

    const pending = await User.findOne({ email }).lean();
    expect(pending).toMatchObject({ emailVerified: false, passwordHash: null });
    expect(pending.emailVerifyTokenHash).toMatch(/^[a-f0-9]{64}$/);

    const token = lastToken(email);
    expect(token).toBeTruthy();
    expect(pending.emailVerifyTokenHash).not.toBe(token); // only the hash is stored

    const info = await c.post('/api/auth/token-info').send({ token, purpose: 'signup' });
    expect(info.body).toEqual({ email });
    expect((await c.post('/api/auth/token-info').send({ token, purpose: 'reset' })).status).toBe(
      400,
    );

    const done = await c.post('/api/auth/complete-signup').send({ token, password: PASSWORD });
    expect(done.status).toBe(200);
    expect(done.body.user).toEqual({
      id: String(pending._id),
      name: 'New Person',
      email,
      avatarUrl: null,
      role: 'customer',
      phone: null,
      emailVerified: true,
      hasPassword: true,
    });
    expect(done.headers['set-cookie']?.[0]).toMatch(/^mb\.sid=.*HttpOnly.*SameSite=Lax/i);

    const me = await c.get('/api/auth/me');
    expect(me.body.user.email).toBe(email);

    // The link is used up: token-info and complete-signup both refuse it now.
    const used = await client().post('/api/auth/token-info').send({ token, purpose: 'signup' });
    expect(used.status).toBe(400);

    // The link works once.
    const again = await client()
      .post('/api/auth/complete-signup')
      .send({ token, password: PASSWORD });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe('TOKEN_INVALID');
  });

  it('login before completing sign-up → SIGNUP_INCOMPLETE', async () => {
    const c = client();
    await c.post('/api/auth/signup').send({ name: 'Half Done', email: 'half@example.com' });
    const res = await c
      .post('/api/auth/login')
      .send({ email: 'half@example.com', password: 'whatever123' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('SIGNUP_INCOMPLETE');
  });

  it('refuses an email that already has an account', async () => {
    const user = await createUser();
    const res = await client()
      .post('/api/auth/signup')
      .send({ name: 'Someone', email: user.email });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');

    const g = await createUser({ passwordHash: null, googleId: 'g-only-1' });
    const res2 = await client().post('/api/auth/signup').send({ name: 'Someone', email: g.email });
    expect(res2.status).toBe(409);
    expect(res2.body.error.code).toBe('USE_GOOGLE');
  });

  it('an expired link is rejected', async () => {
    const c = client();
    await c.post('/api/auth/signup').send({ name: 'Slow Clicker', email: 'slow@example.com' });
    await User.updateOne(
      { email: 'slow@example.com' },
      { $set: { emailVerifyExpiresAt: new Date(Date.now() - 1000) } },
    );
    const res = await c
      .post('/api/auth/complete-signup')
      .send({ token: lastToken('slow@example.com'), password: PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('TOKEN_INVALID');
  });

  it('validates name, email and password length', async () => {
    const res = await client().post('/api/auth/signup').send({ name: 'A', email: 'nope' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details).sort()).toEqual(['email', 'name']);
    const short = await client()
      .post('/api/auth/complete-signup')
      .send({ token: 'a'.repeat(64), password: 'short' });
    expect(short.body.error.details).toHaveProperty('password');
  });

  it('resend-verification answers the same either way', async () => {
    const a = await client()
      .post('/api/auth/resend-verification')
      .send({ email: 'nobody@example.com' });
    await client().post('/api/auth/signup').send({ name: 'Waiting', email: 'waiting@example.com' });
    const b = await client()
      .post('/api/auth/resend-verification')
      .send({ email: 'waiting@example.com' });
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(a.body).toEqual(b.body);
    expect(outbox.filter((m) => m.to === 'waiting@example.com')).toHaveLength(2);
    expect(outbox.some((m) => m.to === 'nobody@example.com')).toBe(false);
  });
});

describe('login and logout', () => {
  it('logs in, reports the user, and logs out', async () => {
    const user = await createUser();
    const c = client();
    const res = await c
      .post('/api/auth/login')
      .send({ email: user.email.toUpperCase(), password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(user.email);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|TokenHash/);
    expect((await User.findById(user._id).lean()).lastLoginAt).toBeInstanceOf(Date);

    expect((await c.get('/api/auth/me')).body.user.id).toBe(String(user._id));
    expect((await c.post('/api/auth/logout')).status).toBe(204);
    expect((await c.get('/api/auth/me')).body).toEqual({ user: null });
  });

  it('wrong password and unknown email look the same', async () => {
    const user = await createUser();
    const wrong = await client()
      .post('/api/auth/login')
      .send({ email: user.email, password: 'not the password' });
    const unknown = await client()
      .post('/api/auth/login')
      .send({ email: 'ghost@example.com', password: 'not the password' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('Google-only accounts are told to use Google; blocked accounts are refused', async () => {
    const g = await createUser({ passwordHash: null, googleId: 'g-only-2' });
    const res = await client().post('/api/auth/login').send({ email: g.email, password: PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('USE_GOOGLE');

    const b = await createUser({ isBlocked: true });
    const blocked = await client()
      .post('/api/auth/login')
      .send({ email: b.email, password: PASSWORD });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('ACCOUNT_BLOCKED');
  });

  it('a blocked user loses their session on the next request', async () => {
    const user = await createUser();
    const c = await loggedInClient(user);
    await User.updateOne({ _id: user._id }, { $set: { isBlocked: true } });
    expect((await c.get('/api/me')).status).toBe(401);
    expect((await c.get('/api/auth/me')).body.user).toBeNull();
  });
});

describe('Google sign-in', () => {
  it('requires an authoritative email and never replaces a different Google identity', async () => {
    const user = await createUser({
      email: 'staff@example.com',
      role: 'admin',
      googleId: 'linked-subject',
    });
    for (const authoritative of [false, true]) {
      verifyGoogleCredential.mockResolvedValueOnce({
        googleId: 'new-subject',
        email: user.email,
        authoritative,
        name: 'Staff',
      });
      await client()
        .post('/api/auth/google')
        .send({ credential: 'x'.repeat(40) })
        .expect(403);
    }
    expect((await User.findById(user._id)).googleId).toBe('linked-subject');
    verifyGoogleCredential.mockResolvedValueOnce({
      googleId: 'unverified-subject',
      email: 'external@example.com',
      authoritative: false,
      name: 'Someone',
    });
    await client()
      .post('/api/auth/google')
      .send({ credential: 'x'.repeat(40) })
      .expect(403);
    expect(await User.exists({ email: 'external@example.com' })).toBeNull();
  });
  it('links Google to an existing email account', async () => {
    const user = await createUser({ email: 'linked@example.com' });
    verifyGoogleCredential.mockResolvedValueOnce({
      authoritative: true,
      googleId: 'google-123',
      email: 'linked@example.com',
      name: 'Ananya From Google',
      picture: 'https://lh3.googleusercontent.com/a/photo',
    });
    const c = client();
    const res = await c.post('/api/auth/google').send({ credential: 'x'.repeat(40) });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      id: String(user._id),
      email: 'linked@example.com',
      name: 'Ananya Sharma', // keeps the existing name
      avatarUrl: 'https://lh3.googleusercontent.com/a/photo',
      hasPassword: true,
    });
    const saved = await User.findById(user._id).lean();
    expect(saved.googleId).toBe('google-123');
    expect(await User.countDocuments({ email: 'linked@example.com' })).toBe(1);
    expect((await c.get('/api/auth/me')).body.user.id).toBe(String(user._id));
  });

  it('finishes an unfinished email sign-up and creates new accounts', async () => {
    await client()
      .post('/api/auth/signup')
      .send({ name: 'Half Way', email: 'halfway@example.com' });
    verifyGoogleCredential.mockResolvedValueOnce({
      authoritative: true,
      googleId: 'google-456',
      email: 'halfway@example.com',
      name: 'Half Way',
      picture: null,
    });
    const linked = await client()
      .post('/api/auth/google')
      .send({ credential: 'x'.repeat(40) });
    expect(linked.body.user).toMatchObject({ emailVerified: true, hasPassword: false });
    expect(
      (await User.findOne({ email: 'halfway@example.com' }).lean()).emailVerifyTokenHash,
    ).toBeNull();

    verifyGoogleCredential.mockResolvedValueOnce({
      authoritative: true,
      googleId: 'google-789',
      email: 'fresh@example.com',
      name: 'Fresh Face',
      picture: null,
    });
    const created = await client()
      .post('/api/auth/google')
      .send({ credential: 'x'.repeat(40) });
    expect(created.status).toBe(200);
    expect(created.body.user).toMatchObject({
      name: 'Fresh Face',
      email: 'fresh@example.com',
      emailVerified: true,
      role: 'customer',
    });
  });

  it('refuses a blocked account found by googleId', async () => {
    await createUser({ googleId: 'google-blocked', isBlocked: true });
    verifyGoogleCredential.mockResolvedValueOnce({
      authoritative: true,
      googleId: 'google-blocked',
      email: 'other@example.com',
      name: 'X Y',
      picture: null,
    });
    const res = await client()
      .post('/api/auth/google')
      .send({ credential: 'x'.repeat(40) });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_BLOCKED');
  });
});

describe('password reset', () => {
  it('signs out other sessions and logs in', async () => {
    const user = await createUser();
    const phone = await loggedInClient(user);
    const laptop = await loggedInClient(user);
    expect(await sessions().countDocuments({ 'session.userId': String(user._id) })).toBe(2);

    const forgot = await client().post('/api/auth/forgot-password').send({ email: user.email });
    expect(forgot.status).toBe(200);
    const token = lastToken(user.email);
    expect(token).toBeTruthy();

    const browser = client();
    const reset = await browser
      .post('/api/auth/reset-password')
      .send({ token, password: 'a brand new password' });
    expect(reset.status).toBe(200);
    expect(reset.body.user.id).toBe(String(user._id));

    expect((await phone.get('/api/auth/me')).body.user).toBeNull();
    expect((await laptop.get('/api/auth/me')).body.user).toBeNull();
    expect((await browser.get('/api/auth/me')).body.user.id).toBe(String(user._id));
    expect(await sessions().countDocuments({ 'session.userId': String(user._id) })).toBe(1);

    const oldPw = await client()
      .post('/api/auth/login')
      .send({ email: user.email, password: PASSWORD });
    expect(oldPw.status).toBe(401);
    const newPw = await client()
      .post('/api/auth/login')
      .send({ email: user.email, password: 'a brand new password' });
    expect(newPw.status).toBe(200);
  });

  it('forgot-password answers the same for unknown emails and lets Google-only users add a password', async () => {
    const unknown = await client()
      .post('/api/auth/forgot-password')
      .send({ email: 'ghost@example.com' });
    expect(unknown.status).toBe(200);
    expect(outbox).toHaveLength(0);

    const g = await createUser({ passwordHash: null, googleId: 'g-only-3' });
    await client().post('/api/auth/forgot-password').send({ email: g.email });
    const res = await client()
      .post('/api/auth/reset-password')
      .send({ token: lastToken(g.email), password: 'now with password' });
    expect(res.body.user.hasPassword).toBe(true);
  });
});

describe('access control', () => {
  it('a non-admin gets 403 on /api/admin/*, anonymous gets 401, an admin gets through', async () => {
    const customer = await createUser();
    const admin = await createUser({ role: 'admin' });

    const anon = await client().get('/api/admin/stats');
    expect(anon.status).toBe(401);
    expect(anon.body.error.code).toBe('UNAUTHENTICATED');

    const asCustomer = await loggedInClient(customer);
    for (const path of ['/api/admin/stats', '/api/admin/orders', '/api/admin/anything/else']) {
      const res = await asCustomer.get(path);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }

    const asAdmin = await loggedInClient(admin);
    const res = await asAdmin.get('/api/admin/stats');
    expect(res.status).toBe(200);
    expect(res.body.days).toHaveLength(30);
  });

  it('rejects state-changing requests from another origin', async () => {
    const user = await createUser();
    const { default: request } = await import('supertest');
    const { createApp } = await import('../src/app.js');
    const app = createApp();
    const evil = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ email: user.email, password: PASSWORD });
    expect(evil.status).toBe(403);
    expect(evil.body.error.code).toBe('BAD_ORIGIN');
    const none = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: PASSWORD });
    expect(none.status).toBe(403);
    const referer = await request(app)
      .post('/api/auth/login')
      .set('Referer', 'http://localhost:5173/login?next=/checkout')
      .send({ email: user.email, password: PASSWORD });
    expect(referer.status).toBe(200);
  });

  it('rate-limits login attempts (10 per 15 minutes)', async () => {
    const c = client();
    for (let i = 0; i < 10; i++) {
      const res = await c
        .post('/api/auth/login')
        .send({ email: 'ghost@example.com', password: 'nope-nope-nope' });
      expect(res.status).toBe(401);
    }
    const blocked = await c
      .post('/api/auth/login')
      .send({ email: 'ghost@example.com', password: 'nope-nope-nope' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
  });
});

it('keeps recovery and resend responses generic during a mail outage', async () => {
  const send = vi.spyOn(mail, 'sendEmail').mockRejectedValue(Error('Mail unavailable'));
  try {
    for (const path of ['forgot-password', 'resend-verification']) {
      const user = await createUser({ emailVerified: path === 'forgot-password' });
      const response = await client()
        .post('/api/auth/' + path)
        .send({ email: user.email })
        .expect(200);
      const unknown = await client()
        .post('/api/auth/' + path)
        .send({ email: 'nobody@example.com' })
        .expect(200);
      expect(response.body).toEqual(unknown.body);
    }
    expect(send).toHaveBeenCalledTimes(2);
  } finally {
    send.mockRestore();
  }
});
it('requires a new login after a role change outside the staff dashboard', async () => {
  const user = await createUser();
  const c = await loggedInClient(user);
  await User.updateOne({ _id: user._id }, { role: 'admin' });
  await c.get('/api/admin/products').expect(401);
  await (await loggedInClient(user)).get('/api/admin/products').expect(200);
});
