import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

describe('GET /api/health', () => {
  it('reports ok while the database is up', async () => {
    const res = await request(createApp()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, db: 'up' });
    expect(res.headers['x-request-id']).toBeTruthy();
  });
});

describe('unknown /api routes', () => {
  it('answer with a JSON 404 in the error shape', async () => {
    const res = await request(createApp()).get('/api/does-not-exist?x=1');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/json/);
    expect(res.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'No API route for GET /api/does-not-exist' },
    });
  });

  it('reject malformed JSON with VALIDATION_ERROR', async () => {
    const res = await request(createApp())
      .post('/api/settings/public')
      .set('Content-Type', 'application/json')
      .send('{"bad json');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
