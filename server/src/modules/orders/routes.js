import { notifyOrder } from '../../services/email/commerce.js';
import { pdf } from '../../services/invoice.js';
import { Router } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import mongoose from 'mongoose';
import { Order } from '../../models/Commerce.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { cart, params, page, text, id } from '../catalog/schemas.js';
import { found, list } from '../catalog/routes.js';
import { checkout, customerOrder, markOrderPaid } from '../../services/orderService.js';
export function verifySignature(body, signature, secret) {
  if (
    !secret ||
    !body ||
    !signature ||
    !/^[a-f0-9]{64}$/i.test(signature) ||
    !timingSafeEqual(
      createHmac('sha256', secret).update(body).digest(),
      Buffer.from(signature, 'hex'),
    )
  )
    throw new AppError(400, 'SIGNATURE_INVALID', 'Invalid signature');
}
export async function webhook(req, res) {
  verifySignature(req.body, req.get('x-razorpay-signature'), env.RAZORPAY_WEBHOOK_SECRET);
  const { event, payload } = z
    .object({ event: text(80), payload: z.record(z.string(), z.unknown()) })
    .parse(JSON.parse(req.body.toString()));
  if (event === 'payment.captured') {
    const p = z
      .object({
        order_id: text(100, 1).nullable(),
        id: text(100, 1),
        amount: z.int().positive(),
        method: text(50).optional(),
        currency: z.literal('INR').optional(),
      })
      .parse(payload.payment?.entity);
    const o =
      p.order_id && (await Order.findOne({ 'payment.razorpayOrderId': p.order_id }, '_id').lean());
    if (o) await markOrderPaid(o._id, { paymentId: p.id, amount: p.amount, method: p.method });
    else req.log.warn('Unmatched captured payment');
  } else if (event === 'refund.processed' || event === 'refund.failed') {
    const rid = text(100, 1).parse(payload.refund?.entity?.id);
    const processed = event === 'refund.processed';
    const lookup = { 'refund.razorpayRefundId': rid };
    // Only the first transition to failed alerts staff. An out-of-order failure
    // must never undo an already processed refund.
    const changed = await Order.findOneAndUpdate(
      {
        ...lookup,
        'refund.status': mongoose.trusted({
          $nin: processed ? ['processed'] : ['failed', 'processed'],
        }),
      },
      {
        $set: {
          'refund.status': processed ? 'processed' : 'failed',
          ...(processed && { 'refund.processedAt': new Date() }),
        },
      },
      { returnDocument: 'after' },
    ).lean();
    if (!changed && !(await Order.exists(lookup))) return res.sendStatus(503);
    if (processed) {
      await Order.updateOne(
        { ...lookup, needsAttention: 'refund_failed' },
        { needsAttention: null },
      );
    } else if (changed) {
      await Order.updateOne(
        { ...lookup, 'refund.status': 'failed', needsAttention: null },
        { needsAttention: 'refund_failed' },
      );
      void notifyOrder({ ...changed, needsAttention: 'refund_failed' }, 'attention');
    }
  } else if (event === 'payment.failed') req.log.info('Payment failed');
  res.sendStatus(200);
}
export function orders(limits) {
  const r = Router();
  r.use(requireAuth);
  for (const credit of [false, true]) {
    r.get(
      '/:id/' + (credit ? 'credit-note' : 'invoice') + '.pdf',
      validate({ params }),
      async (req, res) => {
        const o = found(
          await Order.findOne({
            _id: req.valid.params.id,
            ...(req.user.role !== 'admin' && { user: req.user._id }),
          }).lean(),
        );
        found(credit ? o.creditNote : o.invoice);
        res
          .set('Cache-Control', 'private, no-store')
          .attachment((credit ? 'credit-note-' : 'invoice-') + o.orderNumber + '.pdf')
          .send(await pdf(o, credit));
      },
    );
  }
  const body = cart.extend({
    addressId: id,
    giftNote: text(200).nullish(),
    checkoutKey: z.uuid(),
    expectedTotal: z.int().optional(),
    prices: z.array(z.int()).max(20).optional(),
  });
  r.post('/', limits.order, validate({ body }), async (req, res) =>
    res.json(await checkout(req.user, req.valid.body)),
  );
  r.get('/', validate({ query: z.object({ page }) }), async (req, res) => {
    const data = await list(
      Order,
      { user: req.user._id, 'payment.paidAt': mongoose.trusted({ $exists: true }) },
      req.valid.query,
    );
    res.json({ ...data, items: data.items.map((o) => customerOrder({ ...o, _id: o.id })) });
  });
  const owned = (req) =>
    Order.findOne({ _id: req.valid.params.id, user: req.user._id }).lean().then(found);
  r.get('/:id', validate({ params }), async (req, res) =>
    res.json(customerOrder(await owned(req))),
  );
  r.post(
    '/:id/verify-payment',
    validate({
      params,
      body: z.object({
        razorpay_order_id: text(100, 1),
        razorpay_payment_id: text(100, 1),
        razorpay_signature: text(200, 1),
      }),
    }),
    async (req, res) => {
      const o = await owned(req);
      if (o.status !== 'pending_payment') return res.json({ status: o.status });
      const b = req.valid.body;
      if (b.razorpay_order_id !== o.payment.razorpayOrderId)
        throw new AppError(400, 'PAYMENT_MISMATCH', 'Payment does not match the order.');
      verifySignature(
        b.razorpay_order_id + '|' + b.razorpay_payment_id,
        b.razorpay_signature,
        env.RAZORPAY_KEY_SECRET,
      );
      const result = await markOrderPaid(o._id, {
        paymentId: b.razorpay_payment_id,
        amount: o.pricing.total,
      });
      res.json({ status: result.status, orderNumber: o.orderNumber });
    },
  );
  return r;
}
