import { Router } from 'express';
import { requireAuth } from '../../middleware/requireAuth.js';
import { validate } from '../../middleware/validate.js';
import * as c from './controller.js';
import * as s from './schemas.js';

// /api/me — every route is scoped to req.user (spec §0).
export function accountRouter(limits) {
  const r = Router();
  r.use(requireAuth);
  r.get('/', c.getMe);
  r.patch('/', validate({ body: s.profileBody }), c.patchMe);
  r.patch('/password', limits.auth(), validate({ body: s.changePasswordBody }), c.changePassword);
  r.post('/delete', limits.auth(), validate({ body: s.deleteAccountBody }), c.deleteMe);
  r.get('/addresses', c.listAddresses);
  r.post('/addresses', validate({ body: s.addressBody }), c.addAddress);
  r.patch(
    '/addresses/:id',
    validate({ params: s.addressParams, body: s.addressPatchBody }),
    c.updateAddress,
  );
  r.delete('/addresses/:id', validate({ params: s.addressParams }), c.deleteAddress);
  r.post('/addresses/:id/default', validate({ params: s.addressParams }), c.setDefaultAddress);
  return r;
}
