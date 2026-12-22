import { it, expect, vi, beforeAll } from 'vitest';
import { createHmac, randomUUID } from 'node:crypto';
import { createUser, loggedInClient, client } from './helpers.js';
import { Category, Product, Order, Coupon } from '../src/models/Commerce.js';
import { env } from '../src/config/env.js';
vi.mock('../src/services/razorpay.js', () => ({
  createPayment: vi.fn(async () => ({ id: randomUUID() })),
  refundPayment: vi.fn(async () => ({ id: randomUUID(), status: 'pending' })),
}));
let c, other, admin, p, body;
beforeAll(async () => {
  const u = await createUser({
    addresses: [
      {
        fullName: 'Customer',
        phone: '9876543210',
        line1: '22 South',
        city: 'Mumbai',
        state: 'Maharashtra',
        stateCode: '27',
        pincode: '400001',
      },
    ],
  });
  c = await loggedInClient(u);
  other = await loggedInClient(await createUser());
  admin = await loggedInClient(await createUser({ role: 'admin' }));
  const cat = await Category.create({ name: 'Jar', slug: 'jar' });
  p = await Product.create({
    name: 'Jar One',
    slug: 'one',
    category: cat._id,
    isActive: true,
    variants: [{ sku: 'JAR', price: 50000, mrp: 50000, stock: 5, weightGrams: 100 }],
  });
  await Coupon.create({ code: 'SALE', value: 10, type: 'percent', perUserLimit: 10 });
  body = {
    items: [{ productId: p.id, variantId: p.variants[0].id, qty: 2, price: 1 }],
    addressId: u.addresses[0].id,
    couponCode: 'SALE',
    total: 1,
  };
});
const start = async () => {
  const data = { ...body, checkoutKey: randomUUID() };
  const r = await c.post('/api/orders').send(data).expect(200);
  expect((await c.post('/api/orders').send(data)).body.orderId).toBe(r.body.orderId);
  return r.body;
};
const sign = (payload, key) => createHmac('sha256', key).update(payload).digest('hex');
function capture(o, amount = 99900, payment = 'pay_' + o.orderId) {
  const raw = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: { entity: { order_id: o.razorpay.orderId, id: payment, amount, method: 'upi' } },
    },
  });
  return client()
    .post('/api/webhooks/razorpay')
    .set('Content-Type', 'application/json')
    .set('x-razorpay-signature', sign(raw, env.RAZORPAY_WEBHOOK_SECRET))
    .send(raw);
}
it('verifies payment once across webhook and checkout, ignores tampering', async () => {
  const o = await start();
  expect(o.razorpay.amount).toBe(99900);
  await other.get('/api/orders/' + o.orderId).expect(404);
  const url = '/api/orders/' + o.orderId + '/verify-payment';
  const b = {
    razorpay_order_id: o.razorpay.orderId,
    razorpay_payment_id: 'pay_' + o.orderId,
    razorpay_signature: 'bad',
  };
  await c.post(url).send(b).expect(400);
  await client().post('/api/webhooks/razorpay').send({}).expect(400);
  b.razorpay_signature = sign(
    b.razorpay_order_id + '|' + b.razorpay_payment_id,
    env.RAZORPAY_KEY_SECRET,
  );
  await Promise.all([c.post(url).send(b).expect(200), capture(o).expect(200)]);
  await capture(o).expect(200);
  expect((await Product.findById(p.id)).variants[0].stock).toBe(3);
  expect((await Coupon.findOne()).usedCount).toBe(1);
  expect((await c.get('/api/orders').expect(200)).body.items[0].status).toBe('paid');
  expect((await other.get('/api/orders')).body.items).toHaveLength(0);
});
it('rolls back stock conflicts and alerts on amount mismatch', async () => {
  const o = await start(),
    m = await start();
  await Product.updateOne({ _id: p.id }, { 'variants.0.stock': 1 });
  await capture(o).expect(200);
  expect(await Order.findById(o.orderId).lean()).toMatchObject({
    status: 'paid',
    stockDeducted: false,
    needsAttention: 'stock_conflict',
  });
  await capture(m, 1).expect(200);
  expect((await Order.findById(m.orderId)).needsAttention).toBe('amount_mismatch');
  await admin.get('/api/admin/products').expect(200);
});
import { invoiceData, documentNumber } from '../src/services/invoice.js';
import { stats } from '../src/modules/admin/stats.js';
import { refundPayment } from '../src/services/razorpay.js';
it('splits GST in integer paise, rolls over in April IST and guards the last admin', async () => {
  const o = await Order.findOne({ status: 'paid' }).lean();
  for (const state of ['27', '05']) {
    const { totals: t } = invoiceData(o, {
      gst: { gstin: state, defaultRate: 5, defaultHsn: '3406' },
      store: {},
    });
    expect(t.taxable + t.cgst + t.sgst + t.igst).toBe(o.pricing.total);
    expect(t.igst === 0).toBe(state === '27');
  }
  const number = async (d) => (await documentNumber(false, null, new Date(d))).number;
  expect(await number('2024-03-31T18:29Z')).toBe('MB/23-24/00001');
  expect(await number('2024-03-31T18:30Z')).toBe('MB/24-25/00001');
  const self = (await admin.get('/api/admin/admins').expect(200)).body[0];
  expect((await admin.delete('/api/admin/admins/' + self.id).expect(409)).body.error.code).toBe(
    'LAST_ADMIN',
  );
  await admin.get('/api/admin/customers').expect(200);
  await admin.get('/api/admin/stats').expect(200);
  await admin.get('/api/admin/orders').expect(200);
});
it('counts 00:30 IST, then cancels and restocks only once', async () => {
  const o = await Order.findOneAndUpdate(
    { stockDeducted: true },
    { 'payment.paidAt': new Date('2025-01-01T19:00:00Z') },
    { returnDocument: 'after' },
  );
  const s = await stats('today', new Date('2025-01-02T08:00:00Z'));
  expect(s.days).toEqual([{ date: '2025-01-02', orders: 1, revenue: 99900 }]);
  const cancel = () =>
    admin.post('/api/admin/orders/' + o.id + '/cancel').send({ reason: 'Customer request' });
  const results = await Promise.all([cancel(), cancel()]);
  expect(results.map((x) => x.status).sort()).toEqual([200, 409]);
  expect(refundPayment).toHaveBeenCalledTimes(1);
  expect((await Product.findById(p.id)).variants[0].stock).toBe(3);
  expect((await Coupon.findOne()).usedCount).toBe(0);
});
it('ships, downloads a private invoice and issues a credit note', async () => {
  const gst = (await admin.get('/api/admin/settings').expect(200)).body.gst;
  await admin
    .put('/api/admin/settings')
    .send({ gst: { ...gst, enabled: true, legalName: 'Test shop', gstin: '27ABCDE1234F1Z5' } })
    .expect(200);
  const o = await start();
  await capture(o).expect(200);
  const url = '/api/admin/orders/' + o.orderId;
  await admin
    .post(url + '/ship')
    .send({ courier: 'DTDC', trackingNumber: '123' })
    .expect(200);
  const file = '/api/orders/' + o.orderId;
  await other.get(file + '/invoice.pdf').expect(404);
  const r = await c.get(file + '/invoice.pdf').expect(200);
  expect(r.body.subarray(0, 4).toString()).toBe('%PDF');
  await admin
    .post(url + '/deliver')
    .send({})
    .expect(200);
  await admin
    .post(url + '/refund')
    .send({ reason: 'Damaged' })
    .expect(200);
  await c.get(file + '/credit-note.pdf').expect(200);
  await admin.get(url).expect(200);
});

it('surfaces failed refunds and ignores duplicates and delayed failures after processing', async () => {
  const o = await Order.findOne({ status: 'refunded' });
  const send = (event) => {
    const raw = JSON.stringify({
      event,
      payload: { refund: { entity: { id: o.refund.razorpayRefundId } } },
    });
    return client()
      .post('/api/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', sign(raw, env.RAZORPAY_WEBHOOK_SECRET))
      .send(raw)
      .expect(200);
  };
  await send('refund.failed');
  await send('refund.failed');
  expect(await Order.findById(o.id).lean()).toMatchObject({
    needsAttention: 'refund_failed',
    refund: { status: 'failed' },
  });
  await send('refund.processed');
  await send('refund.failed');
  expect(await Order.findById(o.id).lean()).toMatchObject({
    needsAttention: null,
    refund: { status: 'processed' },
  });
});
it('holds an uncertain refund for review without sending another request or restocking', async () => {
  await Product.updateOne({ _id: p.id }, { 'variants.0.stock': 6 });
  const o = await start();
  await capture(o).expect(200);
  const cancel = () =>
    admin.post('/api/admin/orders/' + o.orderId + '/cancel').send({ reason: 'Changed mind' });
  const { AppError } = await import('../src/utils/AppError.js');
  refundPayment
    .mockClear()
    .mockRejectedValueOnce(new AppError(502, 'REFUND_UNCONFIRMED', 'Check the dashboard'));
  await cancel().expect(502);
  await cancel().expect(409);
  expect(refundPayment).toHaveBeenCalledTimes(1);
  expect(await Order.findById(o.orderId).lean()).toMatchObject({
    status: 'paid',
    needsAttention: 'refund_unconfirmed',
  });
  expect((await Product.findById(p.id)).variants[0].stock).toBe(4);
  await admin
    .post('/api/admin/orders/' + o.orderId + '/resolve')
    .send({})
    .expect(200);
  await cancel().expect(200);
  expect((await Product.findById(p.id)).variants[0].stock).toBe(6);
});
it('refuses stale checkout totals and blocks a pending payment retry when the store closes', async () => {
  const data = { ...body, checkoutKey: randomUUID() };
  const r = await c
    .post('/api/orders')
    .send({ ...data, expectedTotal: 1 })
    .expect(409);
  expect(r.body.error.code).toBe('CART_CHANGED');
  await c.post('/api/orders').send(data).expect(200);
  const { storefront } = (await admin.get('/api/admin/settings')).body;
  try {
    await admin
      .put('/api/admin/settings')
      .send({ storefront: { ...storefront, storeOpen: false } })
      .expect(200);
    expect((await c.post('/api/orders').send(data).expect(409)).body.error.code).toBe(
      'STORE_CLOSED',
    );
  } finally {
    await admin.put('/api/admin/settings').send({ storefront }).expect(200);
  }
});
