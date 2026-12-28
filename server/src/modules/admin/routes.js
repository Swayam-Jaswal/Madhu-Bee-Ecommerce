import { support } from './support.js';
import { ops } from './operations.js';
import { dashboard } from './stats.js';
import { fulfilment } from './fulfilment.js';
import { management } from '../catalog/routes.js';
import { Router } from 'express';
import { AppError } from '../../utils/AppError.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { updatePage } from '../settings/pages.js';

export function adminRouter() {
  const r = Router();
  r.use(requireAuth);
  r.use((req, _res, next) => {
    // Explicit allowlist. Future admin endpoints remain restricted by default.
    if (req.user.role === 'admin') return next();
    if (
      req.user.role === 'catalog' &&
      (/^\/(products|categories)(\/|$)/.test(req.path) ||
        (req.method === 'POST' && req.path === '/uploads/photos'))
    )
      return next();
    throw new AppError(403, 'FORBIDDEN', "You don't have access to this page.");
  });
  r.use('/support', support);
  r.put('/pages/:page', ...updatePage);
  r.use(management, fulfilment, ops, dashboard);
  return r;
}
