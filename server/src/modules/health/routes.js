import { Router } from 'express';
import { pingDb } from '../../config/db.js';

export const healthRouter = Router();

// Render's health check (spec §18). 503 when the database is unreachable.
healthRouter.get('/', async (_req, res) => {
  const db = await pingDb(2000);
  res.set('Cache-Control', 'no-store');
  res.status(db ? 200 : 503).json({ ok: db, db: db ? 'up' : 'down' });
});
