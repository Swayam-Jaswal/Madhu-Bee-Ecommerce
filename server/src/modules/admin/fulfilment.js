import { Router } from 'express';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Order, Product, Coupon } from '../../models/Commerce.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { page, params, text } from '../catalog/schemas.js';
import { dto, found, list, matchText } from '../catalog/routes.js';
import { refundPayment } from '../../services/razorpay.js';
import { getSettings } from '../../services/settings.js';
import { documentNumber, invoiceData, pdf } from '../../services/invoice.js';
import { notifyOrder } from '../../services/email/commerce.js';
import { logger } from '../../utils/logger.js';
const { trusted } = mongoose;
const filters = {
  paid: { status: 'paid' },
  shipped: { status: 'shipped' },
  delivered: { status: 'delivered' },
  cancelled: { status: trusted({ $in: ['cancelled', 'refunded'] }) },
  attention: { needsAttention: trusted({ $ne: null }) },
  pending_payment: { status: 'pending_payment' },
  all: {},
};
const query = z.object({
  page,
  status: z.enum(Object.keys(filters)).default('paid'),
  q: text(120).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  coupon: text(20).optional(),
});
export const fulfilment = Router();
fulfilment.get('/orders', validate({ query }), async (req, res) => {
  const q = req.valid.query,
    f = {};
  if (q.q) f.$or = [{ orderNumber: matchText(q.q) }, { 'customer.email': matchText(q.q) }];
  if (q.coupon) f['coupon.code'] = q.coupon;
  if (q.from || q.to)
    f.createdAt = trusted({
      ...(q.from && { $gte: new Date(q.from + 'T00:00:00+05:30') }),
      ...(q.to && { $lte: new Date(q.to + 'T23:59:59.999+05:30') }),
    });
  const [totals] = await Order.aggregate([
    { $match: f },
    {
      $group: {
        _id: null,
        ...Object.fromEntries(
          ['paid', 'shipped', 'delivered', 'pending_payment'].map((status) => [
            status,
            { $sum: { $cond: [{ $eq: ['$status', status] }, 1, 0] } },
          ]),
        ),
        cancelled: { $sum: { $cond: [{ $in: ['$status', ['cancelled', 'refunded']] }, 1, 0] } },
        attention: { $sum: { $cond: [{ $ifNull: ['$needsAttention', false] }, 1, 0] } },
        all: { $sum: 1 },
      },
    },
  ]);
  const counts = Object.fromEntries(Object.keys(filters).map((k) => [k, totals?.[k] ?? 0]));
  const result = await list(
    Order,
    { ...f, ...filters[q.status] },
    q,
    { createdAt: -1 },
    'orderNumber createdAt customer items.qty pricing status payment.method needsAttention',
  );
  res.json({ ...result, counts });
});
fulfilment.get('/orders/:id', validate({ params }), async (req, res) => {
  const o = found(
    await Order.findById(req.valid.params.id, '-checkoutKey -refundLock')
      .populate({ path: 'statusHistory.by', model: 'User', select: 'name' })
      .lean(),
  );
  res.json(dto(o));
});
const ship = z.object({
  courier: z.enum([
    'Delhivery',
    'Blue Dart',
    'DTDC',
    'India Post',
    'Ekart',
    'Xpressbees',
    'Shiprocket',
    'Other',
  ]),
  trackingNumber: text(100, 1),
  trackingUrl: z.union([z.url({ protocol: /^https?$/ }), z.literal('')]).optional(),
});
const reason = z.object({ reason: text(200, 1) });
const transitions = {
  ship: ['paid'],
  deliver: ['shipped'],
  cancel: ['paid'],
  refund: ['shipped', 'delivered'],
};
const invalid = () =>
  new AppError(409, 'INVALID_TRANSITION', 'This action is no longer available. Refresh the order.');
async function email(o) {
  let attachment;
  try {
    if (o.invoice && ['shipped', 'refunded'].includes(o.status)) {
      const credit = o.status === 'refunded';
      attachment = {
        filename: (credit ? 'credit-note' : 'invoice') + '.pdf',
        content: await pdf(o, credit),
      };
    }
  } catch {
    logger.error({ orderNumber: o.orderNumber }, 'PDF attachment failed');
  }
  await notifyOrder(o, o.status, attachment);
}
export async function transition(id, action, body, by) {
  const refunding = ['cancel', 'refund'].includes(action);
  const settings = await getSettings();
  const where = {
    _id: id,
    refundLock: null,
    ...(action === 'resolve'
      ? { needsAttention: trusted({ $ne: null }) }
      : { status: trusted({ $in: transitions[action] }) }),
  };
  if (action === 'ship') where.needsAttention = null;
  if (refunding || action === 'deliver')
    where.needsAttention = trusted({ $ne: 'refund_unconfirmed' });
  let refund;
  if (refunding) {
    // Lock before external I/O. Never replay a refund inside a retried database transaction.
    const lock = randomUUID();
    const o = await Order.findOneAndUpdate(
      where,
      { refundLock: lock },
      { returnDocument: 'after' },
    ).lean();
    if (!o) throw invalid();
    where.refundLock = lock;
    try {
      const result = await refundPayment(o.payment.razorpayPaymentId, {
        amount: o.payment.amountPaid,
        speed: 'normal',
        notes: { orderNumber: o.orderNumber, reason: body.reason },
      });
      if (!result.id || result.status === 'failed')
        throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'Refund failed. Nothing was changed.');
      refund = {
        razorpayRefundId: result.id,
        amount: o.payment.amountPaid,
        status: result.status || 'pending',
        createdAt: new Date(),
        processedAt: result.status === 'processed' ? new Date() : null,
      };
    } catch (e) {
      const uncertain = e.code === 'REFUND_UNCONFIRMED';
      const updated = await Order.findOneAndUpdate(
        where,
        {
          $unset: { refundLock: 1 },
          ...(uncertain && {
            $set: { needsAttention: 'refund_unconfirmed' },
            $push: {
              statusHistory: {
                status: o.status,
                at: new Date(),
                by,
                note: 'Refund unconfirmed. Check Razorpay before retrying.',
              },
            },
          }),
        },
        { returnDocument: 'after' },
      ).lean();
      if (uncertain && updated) void notifyOrder(updated, 'attention');
      throw e;
    }
  }
  const updated = await mongoose.connection.transaction(async (session) => {
    const o = await Order.findOne(where).session(session);
    if (!o) throw invalid();
    const now = new Date();
    if (action === 'ship') {
      o.status = 'shipped';
      o.shipment = { ...body, shippedAt: now };
      if (settings.gst.enabled)
        o.invoice = { ...invoiceData(o, settings), ...(await documentNumber(false, session, now)) };
    } else if (action === 'deliver') {
      o.status = 'delivered';
      o.shipment.deliveredAt = now;
    } else if (action === 'resolve') {
      o.needsAttention = null;
    } else {
      o.refund = refund;
      o.refundLock = undefined;
      o.needsAttention = null;
      o.cancelReason = body.reason;
      o.status = action === 'cancel' ? 'cancelled' : 'refunded';
      if (o.invoice) o.creditNote = await documentNumber(true, session, now);
      if (action === 'cancel' && o.stockDeducted) {
        for (const l of o.items) {
          const result = await Product.updateOne(
            { _id: l.product, 'variants._id': l.variantId },
            { $inc: { 'variants.$.stock': l.qty, soldCount: -l.qty, __v: 1 } },
            { session },
          );
          if (!result.modifiedCount) throw Error('Missing ordered variant');
        }
        if (o.coupon)
          await Coupon.updateOne(
            { code: o.coupon.code, usedCount: trusted({ $gt: 0 }) },
            { $inc: { usedCount: -1 } },
            { session },
          );
      }
    }
    o.statusHistory.push({
      status: o.status,
      by,
      at: now,
      note: action === 'resolve' ? 'Marked resolved' : body.reason,
    });
    await o.save({ session });
    return o.toObject();
  });
  if (refunding || action === 'ship') void email(updated);
  return updated;
}
for (const action of [...Object.keys(transitions), 'resolve']) {
  fulfilment.post(
    '/orders/:id/' + action,
    validate({
      params,
      body:
        action === 'ship' ? ship : ['cancel', 'refund'].includes(action) ? reason : z.object({}),
    }),
    async (req, res) => {
      const o = await transition(req.valid.params.id, action, req.valid.body, req.user._id);
      res.json({ status: o.status });
    },
  );
}
