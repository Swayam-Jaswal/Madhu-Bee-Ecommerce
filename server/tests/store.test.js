import { expect, it, beforeAll } from 'vitest';
import { client, createUser, loggedInClient } from './helpers.js';
import { priceCart } from '../src/services/pricing.js';
import { Coupon, Product } from '../src/models/Commerce.js';
let admin, p, items;
beforeAll(async () => {
  admin = await loggedInClient(await createUser({ role: 'admin' }));
  const { id } = (
    await admin.post('/api/admin/categories').send({ name: 'Pillar', slug: 'pillar' }).expect(201)
  ).body;
  p = (
    await admin
      .post('/api/admin/products')
      .send({
        name: 'Honey candle',
        slug: 'honey',
        category: id,
        isActive: true,
        images: [{ url: '/images/candles/test.svg', alt: 'Honey', publicId: '' }],
        options: [
          { name: 'Color', values: [{ value: 'Gold' }, { value: 'Ivory' }] },
          { name: 'Size', values: [{ value: 'S' }, { value: 'M' }] },
        ],
        variants: [50000, 49900, 20000].map((price, i) => ({
          sku: 'SKU-' + i,
          optionValues: [i ? 'Ivory' : 'Gold', i === 2 ? 'M' : 'S'],
          price,
          mrp: 50000,
          stock: i === 2 ? 0 : 4,
          weightGrams: 50,
        })),
      })
      .expect(201)
  ).body;
  items = p.variants.map((v) => ({ productId: p.id, variantId: v._id, qty: 1 }));
  await Coupon.create([
    { code: 'SAVE', type: 'percent', value: 11 },
    { code: 'CAPS', type: 'percent', value: 30, maxDiscount: 1200 },
    { code: 'FLAT', type: 'flat', value: 100001 },
    { code: 'SHIP', type: 'free_shipping', value: 0, minSubtotal: 50000 },
  ]);
});
it('searches active products and hides exact stock', async () => {
  const c = client();
  const result = (
    await c.get('/api/products?q=honey&color=gold&inStock=1&category=pillar').expect(200)
  ).body;
  expect(result.total).toBe(1);
  expect(result.facets.colors).toHaveLength(2);
  const detail = (await c.get('/api/products/honey').expect(200)).body;
  expect(detail.variants[0].stock).toBeUndefined();
  expect(detail.variants[0].stockLeft).toBe(4);
  expect((await c.get('/api/products?minPrice=501')).body.total).toBe(0);
});
it('prices at the shipping boundary and allocates every paise', async () => {
  for (const [couponCode, discount, shippingFee] of [
    [null, 0, 0],
    ['save', 10989, 9900],
    ['CAPS', 1200, 9900],
    ['FLAT', 99800, 9900],
  ]) {
    const q = await priceCart({ items: items.slice(0, 2), couponCode });
    expect(q).toMatchObject({ discount, shippingFee, subtotal: 99900 });
    expect(q.lines.reduce((n, l) => n + l.lineDiscount, 0)).toBe(discount);
  }
  expect((await priceCart({ items: [items[0]], couponCode: 'SHIP' })).shippingFee).toBe(0);
  expect((await priceCart({ items: [items[1]], couponCode: 'SHIP' })).coupon.error.code).toBe(
    'COUPON_MIN_SUBTOTAL',
  );
});
it('merges duplicates and reports changes', async () => {
  const q = await priceCart({
    items: [items[0], { ...items[0], qty: 6 }, items[2], { ...items[1], variantId: p.id }],
  });
  expect(q.lines.map((l) => l.issue)).toEqual(['QTY_REDUCED', 'OUT_OF_STOCK', 'UNAVAILABLE']);
  expect(q.subtotal).toBe(200000);
  expect(await Product.countDocuments()).toBe(1);
});
import { outbox } from '../src/services/email/send.js';
import { headForPath } from '../src/services/seo.js';
it('provides product metadata, handles missing slugs, and traps contact spam', async () => {
  const c = client();
  const { head } = await headForPath('/products/honey');
  expect(head).toContain('Honey candle');
  const schema = JSON.parse(head.match(/<script [^>]+>(.*)<\/script>/)[1]);
  expect(schema['@type']).toBe('ProductGroup');
  expect(schema.hasVariant).toHaveLength(3);
  expect(schema.hasVariant[1].offers).toMatchObject({
    price: '499.00',
    priceCurrency: 'INR',
    availability: 'https://schema.org/InStock',
  });
  expect(schema.hasVariant[2].offers.availability).toMatch(/OutOfStock$/);
  expect(schema.hasVariant[0].offers.url).toContain('/products/honey?variant=' + p.variants[0]._id);
  expect(head).toContain('rel="canonical"');
  expect((await headForPath('/products/honey', true)).head).toContain('noindex');
  expect((await headForPath('/shop/pillar')).head).toContain('Pillar · Madhu-Bee');
  expect((await headForPath('/shop/missing')).status).toBe(404);
  const sitemap = (await c.get('/sitemap.xml')).text;
  expect(sitemap).toContain('/products/honey');
  expect(sitemap).toContain('<image:loc>');
  expect(sitemap).not.toContain('/admin');
  expect((await c.get('/robots.txt')).text).toContain('Allow: /api/media/');
  expect((await c.get('/robots.txt')).text).toContain('Disallow: /admin');
  const n = outbox.length;
  await c.post('/api/contact').send({ website: 'spam' }).expect(204);
  expect(outbox).toHaveLength(n);
  await c
    .post('/api/contact')
    .send({ name: 'Test Person', email: 'shop@example.com', message: '<script>hello</script>' })
    .expect(201);
  expect(outbox).toHaveLength(n + 2);
  expect(outbox.slice(n).find((m) => m.subject.startsWith('[Admin]')).html).toContain(
    '&lt;script&gt;',
  );
});
it('duplicates with fresh IDs and SKUs, and prevents publishing invalid combinations', async () => {
  const path = '/api/admin/products/' + p.id;
  const dupe = (await admin.post(path + '/duplicate').expect(201)).body;
  expect(dupe.isActive).toBe(false);
  expect(dupe.variants[0].sku).toBe('SKU-0-COPY');
  expect(dupe.variants[0]._id).not.toBe(p.variants[0]._id);
  const draft = '/api/products/' + dupe.slug;
  await client().get(draft).expect(404);
  await admin.get(draft + '?preview=1').expect(200);
  await admin
    .put(path)
    .send({ ...p, images: [] })
    .expect(400);
  const variants = structuredClone(p.variants);
  variants[0].optionValues = ['Ivory', 'S'];
  await admin
    .put(path)
    .send({ ...p, variants })
    .expect(400);
  await admin.delete('/api/admin/categories/' + p.category).expect(409);
  await admin.delete('/api/admin/products/' + dupe.id).expect(204);
});
it('protects admin and customer data and revokes sessions when blocking', async () => {
  const u = await createUser();
  const session = await loggedInClient(u);
  const path = '/api/admin/customers/' + u.id;
  const result = await admin.get(path).expect(200);
  expect(JSON.stringify(result.body)).not.toContain('passwordHash');
  expect(result.body.methods).toContain('Email & password');
  await admin
    .patch(path + '/block')
    .send({ isBlocked: true })
    .expect(204);
  await session.get('/api/me').expect(401);
  await admin
    .patch(path + '/block')
    .send({ isBlocked: false })
    .expect(204);
  await admin.post('/api/admin/admins').send({ email: u.email }).expect(204);
  await admin
    .patch(path + '/block')
    .send({ isBlocked: true })
    .expect(404);
  await admin.delete('/api/admin/admins/' + u.id).expect(204);
});
it('checks scheduled, expired, exhausted and inactive offers', async () => {
  for (const [code, data, reason] of [
    ['LATE', { startsAt: new Date(Date.now() + 86400000) }, 'NOT_STARTED'],
    ['GONE', { endsAt: new Date(0) }, 'EXPIRED'],
    ['FULL', { usageLimit: 1, usedCount: 1 }, 'USED_UP'],
    ['OFFS', { isActive: false }, 'INVALID'],
  ]) {
    await Coupon.create({ code, type: 'percent', value: 10, ...data });
    const quote = await priceCart({ items: items.slice(0, 1), couponCode: code });
    expect(quote.coupon.error.code).toBe('COUPON_' + reason);
    expect(quote.canCheckout).toBe(false);
  }
});
it('rejects stale stock updates, edits settings and reflects store closure immediately', async () => {
  const path = '/api/admin/products/' + p.id;
  await admin
    .put(path)
    .send({ ...p, name: 'New name' })
    .expect(200);
  await admin.put(path).send(p).expect(409);
  const { storefront, gst } = (await admin.get('/api/admin/settings')).body;
  await admin
    .put('/api/admin/settings')
    .send({ gst: { ...gst, enabled: true } })
    .expect(400);
  await admin
    .put('/api/admin/settings')
    .send({ storefront: { ...storefront, storeOpen: false } })
    .expect(200);
  const q = await client()
    .post('/api/cart/quote')
    .send({ items: items.slice(0, 1) })
    .expect(200);
  expect(q.body.canCheckout).toBe(false);
  expect(q.body.storeOpen).toBe(false);
});
