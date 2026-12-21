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
