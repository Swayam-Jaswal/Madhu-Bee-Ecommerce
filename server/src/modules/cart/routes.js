import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { loadSessionUser } from '../../middleware/requireAuth.js';
import { cart } from '../catalog/schemas.js';
import { priceCart } from '../../services/pricing.js';
export function cartRouter(limits) {
  const r = Router();
  r.post('/quote', limits.quote, validate({ body: cart }), async (req, res) =>
    res.json(await priceCart({ ...req.valid.body, user: await loadSessionUser(req, res) })),
  );
  return r;
}
