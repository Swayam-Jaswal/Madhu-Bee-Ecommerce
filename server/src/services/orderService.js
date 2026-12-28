import mongoose from 'mongoose';
import { Order, Product, Coupon, nextNumber } from '../models/Commerce.js';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';
import { priceCart } from './pricing.js';
import { createPayment } from './razorpay.js';
import { notifyOrder } from './email/commerce.js';
import { getSettings, orderAvailability } from './settings.js';
import { toAddressDto } from '../models/User.js';
import { found } from '../modules/catalog/routes.js';
export function customerOrder(o) {
  const {
    orderNumber,
    createdAt,
    status,
    items,
    pricing,
    giftNote,
    shippingAddress,
    shipment,
    coupon,
    refund,
  } = o;
  return {
    id: o._id,
    orderNumber,
    createdAt,
    status,
    items,
    pricing,
    giftNote,
    shippingAddress,
    shipment,
    coupon: coupon ? { code: coupon.code } : null,
    refund: refund ? { amount: refund.amount, status: refund.status } : null,
    hasInvoice: !!o.invoice,
    hasCreditNote: !!o.creditNote,
    timeline: o.statusHistory.map(({ status, at }) => ({ status, at })),
  };
}
function payload(o) {
  if (o.status !== 'pending_payment')
    throw new AppError(409, 'ORDER_ALREADY_PLACED', 'This checkout has already been used.');
  if (!o.payment?.razorpayOrderId)
    throw new AppError(409, 'PAYMENT_STARTING', 'Payment is already starting.');
  return {
    orderId: o._id,
    orderNumber: o.orderNumber,
    razorpay: {
      keyId: env.RAZORPAY_KEY_ID,
      orderId: o.payment.razorpayOrderId,
      amount: o.pricing.total,
      currency: 'INR',
      name: 'Madhu-Bee',
      description: 'Order ' + o.orderNumber,
      image: env.APP_ORIGIN + '/logo.png',
      prefill: { name: o.customer.name, email: o.customer.email, contact: o.customer.phone },
    },
  };
}
export async function checkout(user, data) {
  const key = { user: user._id, checkoutKey: data.checkoutKey };
  const { storeOpen, closedMessage } = orderAvailability(await getSettings());
  if (!storeOpen) throw new AppError(409, 'STORE_CLOSED', closedMessage);
  const existing = await Order.findOne(key).lean();
  if (existing) return payload(existing);
  const address = toAddressDto(
    found(
      (await mongoose.model('User').findById(user._id, 'addresses')).addresses.id(data.addressId),
    ),
  );
  const q = await priceCart({ ...data, user });
  if (!q.lines.length) throw new AppError(400, 'CART_EMPTY', 'Your cart is empty');
  if (
    !q.canCheckout ||
    (data.expectedTotal != null && data.expectedTotal !== q.total) ||
    (data.prices && q.lines.some((l, i) => data.prices[i] !== l.unitPrice))
  )
    throw new AppError(409, 'CART_CHANGED', 'Some items changed — please review', q);
  const { subtotal, discount, shippingFee, total } = q;
  if (!env.isTest && (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET))
    throw new AppError(
      503,
      'PAYMENT_UNAVAILABLE',
      'Payments are not configured yet. Your cart is saved.',
    );
  const orderNumber = 'MB-' + (100000 + (await nextNumber('order')));
  let order;
  try {
    order = await Order.create({
      ...key,
      orderNumber,
      customer: { name: user.name, email: user.email, phone: address.phone },
      shippingAddress: address,
      giftNote: data.giftNote,
      items: q.lines.map((l) => ({ ...l, product: l.productId })),
      pricing: { subtotal, discount, shippingFee, total },
      coupon: q.coupon,
      status: 'pending_payment',
      statusHistory: [{ status: 'pending_payment', by: null }],
    });
  } catch (e) {
    if (e.code === 11000) return payload(found(await Order.findOne(key).lean()));
    throw e;
  }
  let payment;
  try {
    payment = await createPayment({
      amount: total,
      currency: 'INR',
      receipt: orderNumber,
      notes: { orderId: String(order._id) },
    });
  } catch (err) {
    order.status = 'cancelled';
    order.statusHistory.push({ status: 'cancelled', note: 'payment could not start' });
    await order.save();
    throw err instanceof AppError
      ? err
      : new AppError(
          502,
          'PAYMENT_PROVIDER_ERROR',
          'We couldn’t start the payment. Please try again.',
        );
  }
  order.payment.razorpayOrderId = payment.id;
  await order.save();
  return payload(order);
}
class StockConflict extends Error {}
export async function markOrderPaid(orderId, { paymentId, amount, method }) {
  const now = new Date();
  const filter = {
    _id: orderId,
    status: 'pending_payment',
    'pricing.total': amount,
    needsAttention: null,
  };
  const patch = (conflict) => ({
    $set: {
      status: 'paid',
      stockDeducted: !conflict,
      needsAttention: conflict ? 'stock_conflict' : null,
      'payment.razorpayPaymentId': paymentId,
      'payment.amountPaid': amount,
      'payment.paidAt': now,
      'payment.method': method,
    },
    $push: { statusHistory: { status: 'paid', at: now, by: null } },
  });
  let order;
  try {
    order = await mongoose.connection.transaction(async (session) => {
      const o = await Order.findOneAndUpdate(filter, patch(false), {
        returnDocument: 'after',
        session,
      }).lean();
      if (!o) return null;
      for (const l of o.items) {
        const r = await Product.updateOne(
          {
            _id: l.product,
            variants: mongoose.trusted({
              $elemMatch: { _id: l.variantId, stock: { $gte: l.qty } },
            }),
          },
          { $inc: { 'variants.$.stock': -l.qty, soldCount: l.qty, __v: 1 } },
          { session },
        );
        if (!r.modifiedCount) throw new StockConflict();
      }
      if (o.coupon)
        await Coupon.updateOne({ code: o.coupon.code }, { $inc: { usedCount: 1 } }, { session });
      return o;
    });
  } catch (e) {
    if (!(e instanceof StockConflict)) throw e;
    order = await Order.findOneAndUpdate(filter, patch(true), { returnDocument: 'after' }).lean();
  }
  if (order) {
    void notifyOrder(order, 'paid');
    void notifyOrder(order, 'new');
    if (order.needsAttention) void notifyOrder(order, 'attention');
    return order;
  }
  const current = found(await Order.findById(orderId).lean());
  if (current.payment?.razorpayPaymentId === paymentId) {
    if (method && !current.payment.method)
      await Order.updateOne({ _id: orderId }, { 'payment.method': method });
    return current;
  }
  const flag = current.status === 'pending_payment' ? 'amount_mismatch' : 'duplicate_payment';
  const flagged = await Order.findOneAndUpdate(
    { _id: orderId, status: current.status, needsAttention: mongoose.trusted({ $ne: flag }) },
    { needsAttention: flag },
    { returnDocument: 'after' },
  ).lean();
  if (flagged) void notifyOrder(flagged, 'attention');
  return flagged ?? current;
}
