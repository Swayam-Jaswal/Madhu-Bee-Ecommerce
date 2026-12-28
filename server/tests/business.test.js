import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { client, createUser, loggedInClient, PASSWORD } from './helpers.js';
import { Product, Order } from '../src/models/Commerce.js';
import { pages } from '../../shared/pages.js';
import { stats } from '../src/modules/admin/stats.js';
import { pageMetadata } from '../../shared/seo.js';

it('keeps the signed cookie across app restarts and invalidates it on logout', async () => {
  const user = await createUser();
  const login = await client()
    .post('/api/auth/login')
    .send({ email: user.email, password: PASSWORD })
    .expect(200);
  const cookie = login.headers['set-cookie'][0];
  expect(cookie).toMatch(/HttpOnly/i);
  expect(cookie).toMatch(/SameSite=Lax/i);
  expect(Date.parse(cookie.match(/Expires=([^;]+)/i)[1]) - Date.now()).toBeGreaterThan(
    29 * 86400000,
  );
  const id = cookie.split(';')[0];
  const restored = await client().get('/api/auth/me').set('Cookie', id).expect(200);
  expect(restored.body.user.id).toBe(user.id);
  await client().post('/api/auth/logout').set('Cookie', id);
  expect((await client().get('/api/auth/me').set('Cookie', id)).body.user).toBeNull();
});

it('restricts page publishing to administrators and prevents overwriting a newer revision', async () => {
  const admin = await loggedInClient(await createUser({ role: 'admin' }));
  const catalog = await loggedInClient(await createUser({ role: 'catalog' }));
  for (const name of Object.keys(pages)) {
    const url = '/api/settings/pages/' + name;
    const edit = '/api/admin/pages/' + name;
    const { body } = await client().get(url).expect(200);
    expect(body.version).toBe(0);
    const key = Object.keys(body.values)[0];
    const updated = { version: 0, values: { ...body.values, [key]: 'New heading' } };
    await catalog.put(edit).send(updated).expect(403);
    await admin.put(edit).send(updated).expect(200);
    const published = (await client().get(url)).body;
    expect(published.values[key]).toBe('New heading');
    expect(published.version).toBe(1);
    expect(published.updatedBy).toBeUndefined();
    await admin.put(edit).send(updated).expect(409);
    await admin.put(edit).send({ version: 1, values: body.values }).expect(200);
  }
  const { body } = await client().get('/api/settings/pages/about');
  await admin
    .put('/api/admin/pages/about')
    .send({ ...body, values: { ...body.values, hero: 'https://other.example/test.png' } })
    .expect(400);
  await admin
    .put('/api/admin/pages/about')
    .send({ ...body, values: { ...body.values, heading: ' ' } })
    .expect(400);
});

it('imports three real designs once, blocks unpriced sales and lets the owner release a candle', async () => {
  const seed = () =>
    promisify(execFile)(process.execPath, [join(import.meta.dirname, '../scripts/collection.js')], {
      env: {
        ...process.env,
        NODE_ENV: 'development',
        LOG_LEVEL: 'silent',
        EMAIL_TRANSPORT: 'console',
      },
    });
  await seed();
  await seed();
  const list = (await client().get('/api/products').expect(200)).body;
  expect(list.total).toBe(3);
  const samples = list.items.filter((p) => p.isSample);
  expect(samples.map((p) => p.priceMin)).toEqual([69900, 34900]);
  const cart = await client()
    .post('/api/cart/quote')
    .send({
      items: samples.map((p) => ({ productId: p.id, variantId: p.quickAddVariantId, qty: 1 })),
    })
    .expect(200);
  expect(cart.body).toMatchObject({ subtotal: 104800, canCheckout: false });
  const candle = list.items.find((p) => p.comingSoon);
  expect(candle.inStock).toBe(false);
  const detail = (await client().get('/api/products/' + candle.slug)).body;
  expect(
    pageMetadata('https://example.com', '/products/' + candle.slug, { product: detail }).json,
  ).toBeFalsy();
  const admin = await loggedInClient(await createUser({ role: 'admin' }));
  const samplePath = '/api/admin/products/' + samples[0].id;
  const sample = (await admin.get(samplePath)).body;
  sample.isSample = false;
  await admin.put(samplePath).send(sample).expect(400);
  sample.variants[0].weightGrams = 210;
  sample.packSize = 2;
  await admin.put(samplePath).send(sample).expect(200);
  const released = await client()
    .post('/api/cart/quote')
    .send({
      items: [{ productId: sample.id, variantId: sample.variants[0]._id, qty: 1 }],
    })
    .expect(200);
  expect(released.body.canCheckout).toBe(true);
  expect(released.body.lines[0].variantLabel).toBe('Pack of 2');
  const path = '/api/admin/products/' + candle.id;
  const product = (await admin.get(path)).body;
  const variant = product.variants[0];
  const quote = () =>
    client()
      .post('/api/cart/quote')
      .send({ items: [{ productId: candle.id, variantId: variant._id, qty: 1 }] });
  expect((await quote()).body.canCheckout).toBe(false);
  variant.stock = 3;
  await admin.put(path).send(product).expect(400);
  product.comingSoon = false;
  await admin.put(path).send(product).expect(400);
  Object.assign(variant, { price: 59900, mrp: 59900, weightGrams: 210 });
  await admin.put(path).send(product).expect(200);
  expect((await quote()).body).toMatchObject({ canCheckout: true, subtotal: 59900 });
  await seed();
  expect((await Product.findById(candle.id)).variants[0].stock).toBe(3);
});

it('counts settled refunds separately, fills missing days and excludes unpaid orders', async () => {
  const now = new Date('2026-05-07T12:00:00Z');
  const cases = ['pending_payment', 'paid', 'delivered', 'shipped', 'refunded', 'cancelled'];
  await Order.insertMany(
    cases.map((status, i) => ({
      status,
      orderNumber: 'MB-STATS-' + i,
      payment: i ? { paidAt: now } : {},
      pricing: { total: 10001 },
      refund:
        i > 3
          ? {
              createdAt: now,
              processedAt: i === 4 ? now : null,
              status: i === 4 ? 'processed' : 'pending',
              amount: 10001,
            }
          : null,
    })),
  );
  const data = await stats('7d', now);
  expect(data).toMatchObject({
    revenue: 30003,
    orders: 3,
    average: 10001,
    refunds: { count: 1, amount: 10001 },
  });
  expect(data.days).toHaveLength(7);
  expect(data.days[0].orders).toBe(0);
  expect(data.days[6].orders).toBe(3);
  expect(data.toShip).toHaveLength(1);
  expect(data.recent).toHaveLength(5);
  const admin = await loggedInClient(await createUser({ role: 'admin' }));
  const orders = await admin.get('/api/admin/orders').expect(200);
  expect(orders.body.counts).toMatchObject({ paid: 1, all: 6, pending_payment: 1, cancelled: 2 });
});
