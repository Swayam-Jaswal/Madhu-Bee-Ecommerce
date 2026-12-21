import { ops } from './operations.js';
import { dashboard } from './stats.js';
import { fulfilment } from './fulfilment.js';
import { management } from '../catalog/routes.js';
import { Router } from 'express';
import { requireAdmin } from '../../middleware/requireAuth.js';

// /api/admin/* — every route needs the admin role (spec §13). Area routers arrive from M3.
export function adminRouter() {
  const r = Router();
  r.use(requireAdmin);
  r.use(management, fulfilment, ops, dashboard);
  return r;
}
