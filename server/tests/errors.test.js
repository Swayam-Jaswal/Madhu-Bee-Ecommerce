import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requestLog } from '../src/utils/logger.js';
import { createApp } from '../src/app.js';
import { AppError } from '../src/utils/AppError.js';
import { validate } from '../src/middleware/validate.js';
import { assertSafeTestDb } from './guard.js';
import { dbNameFromUri } from '../src/config/db.js';
import { client } from './helpers.js';

function appWith(handler, ...middleware) {
  return createApp({
    apiRouters(api) {
      api.post('/_test', ...middleware, handler);
    },
  });
}

describe('error handler', () => {
  it('passes AppError through as given', async () => {
    const app = appWith(() => {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    });
    const res = await client(app).post('/api/_test');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: { code: 'EMAIL_TAKEN', message: 'An account with this email already exists' },
    });
  });

  it('maps ZodError to 400 VALIDATION_ERROR with field details', async () => {
    const schema = z.object({ email: z.email(), name: z.string().min(2) });
    const app = appWith((req, res) => res.json(req.valid.body), validate({ body: schema }));
    const bad = await client(app).post('/api/_test').send({ email: 'nope', name: 'A' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(bad.body.error.details).sort()).toEqual(['email', 'name']);
    const good = await client(app)
      .post('/api/_test')
      .send({ email: 'a@b.co', name: 'Ann', extra: 1 });
    expect(good.status).toBe(200);
    expect(good.body).toEqual({ email: 'a@b.co', name: 'Ann' });
  });

  it('maps a Mongo duplicate key to 409 DUPLICATE', async () => {
    const app = appWith(() => {
      const err = new Error('E11000');
      err.code = 11000;
      err.keyPattern = { email: 1 };
      throw err;
    });
    const res = await client(app).post('/api/_test');
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'DUPLICATE',
      details: { email: 'Already in use' },
    });
  });

  it('maps a CastError to 400 INVALID_ID', async () => {
    const app = appWith(async () => {
      await mongoose.connection.db; // async handler: Express 5 forwards the rejection
      throw new mongoose.Error.CastError('ObjectId', 'zzz', '_id');
    });
    const res = await client(app).post('/api/_test');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ID');
  });

  it('hides unexpected errors behind a generic 500', async () => {
    const app = appWith(async () => {
      throw new Error('database password is hunter2');
    });
    const res = await client(app).post('/api/_test');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
    });
    expect(JSON.stringify(res.body)).not.toContain('hunter2');
  });
});

describe('test database guard', () => {
  const dev = 'mongodb+srv://u:p@c.x.mongodb.net/madhubee_dev?retryWrites=true';
  const test = 'mongodb+srv://u:p@c.x.mongodb.net/madhubee_test?retryWrites=true';

  it('reads database names from connection strings', () => {
    expect(dbNameFromUri(dev)).toBe('madhubee_dev');
    expect(dbNameFromUri('mongodb://h1:1,h2:2/madhubee_test')).toBe('madhubee_test');
    expect(dbNameFromUri('mongodb://u:p%2F@h/')).toBe('');
    expect(dbNameFromUri('mongodb://h:27017')).toBe('');
  });

  it('only accepts the loopback fixture, never an Atlas URI', () => {
    const local = 'mongodb://127.0.0.1:27017/mb_test?replicaSet=rs0';
    expect(assertSafeTestDb(local, dev)).toBe('mb_test');
    expect(() => assertSafeTestDb(test, dev)).toThrow(/local/);
    expect(() => assertSafeTestDb(local, local)).toThrow(/different database/);
    expect(() => assertSafeTestDb()).toThrow(/not set/);
    expect(() => assertSafeTestDb('mongodb://127.0.0.1:27017/')).toThrow(/must name/);
  });
  it('rejects unrelated local databases', () => {
    expect(() => assertSafeTestDb('mongodb://127.0.0.1:27017/dev')).toThrow(/local/);
  });
});

it('omits URL parameters, request bodies and referrers from access logs', () => {
  const log = requestLog({
    method: 'GET',
    url: '/reset-password?token=private',
    id: 'sample',
    body: { password: 'private' },
    headers: { cookie: 'private', referer: 'private' },
  });
  expect(log).toEqual({ method: 'GET', path: '/reset-password', id: 'sample' });
});
