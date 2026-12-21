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
  expect(head).toContain('AggregateOffer');
  expect((await headForPath('/shop/missing')).status).toBe(404);
  expect((await c.get('/sitemap.xml')).text).toContain('/products/honey');
  expect((await c.get('/robots.txt')).text).toContain('Disallow: /admin');
  const n = outbox.length;
  await c.post('/api/contact').send({ website: 'spam' }).expect(204);
  expect(outbox).toHaveLength(n);
  await c
    .post('/api/contact')
    .send({ name: 'Test Person', email: 'shop@example.com', message: '<script>hello</script>' })
    .expect(204);
  expect(outbox.at(-1).html).toContain('&lt;script&gt;');
});
