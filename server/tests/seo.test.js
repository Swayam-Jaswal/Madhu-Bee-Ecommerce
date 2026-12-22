import { parseEnv } from '../src/config/env.js';
import { it, expect } from 'vitest';
import { pages, pageMetadata } from '../../shared/seo.js';
import { headForPath } from '../src/services/seo.js';

it('serves distinct titles, descriptions and canonical URLs for public pages', async () => {
  const heads = await Promise.all(Object.keys(pages).map((path) => headForPath(path)));
  for (const { status, head } of heads) {
    expect(status).toBe(200);
    expect(head).toContain('rel="canonical"');
    expect(head).not.toContain('noindex');
  }
  for (const pattern of [
    /<title[^>]*>(.*?)<\/title>/,
    /name="description" content="(.*?)"/,
    /rel="canonical" href="(.*?)"/,
  ]) {
    expect(new Set(heads.map(({ head }) => head.match(pattern)[1])).size).toBe(heads.length);
  }
});
it('does not index account, order, search, admin and unknown pages', async () => {
  for (const path of [
    '/account',
    '/account/addresses',
    '/order/example/success',
    '/login',
    '/admin/products',
    '/complete-signup',
    '/search',
    '/checkout',
    '/cart',
    '/other',
  ]) {
    const { head, noindex } = await headForPath(path);
    expect(noindex).toBe(true);
    expect(head).not.toContain('canonical');
    expect(head).toContain('content="noindex"');
  }
});
it('describes a single SKU, omits disabled variants and safely serializes product copy', () => {
  const product = {
    name: 'Tea light',
    slug: 'tea-light',
    shortDescription: 'Wax </script> & honey',
    options: [],
    images: [{ url: '/api/media/candle.webp' }],
    variants: [
      { isActive: false, price: 1, sku: 'OLD' },
      { isActive: true, stock: 0, price: 31950, sku: 'TEA', optionValues: [] },
    ],
  };
  const meta = pageMetadata('https://shop.example', '/products/tea-light', { product });
  expect(meta.json).not.toContain('<');
  expect(JSON.parse(meta.json)).toMatchObject({
    '@type': 'Product',
    sku: 'TEA',
    description: product.shortDescription,
    image: ['https://shop.example/api/media/candle.webp'],
    offers: {
      price: '319.50',
      priceCurrency: 'INR',
      availability: 'https://schema.org/OutOfStock',
    },
  });
  expect(
    pageMetadata('https://shop.example', '/products/tea-light', { product, noindex: true }).json,
  ).toBeUndefined();
});

it('uses a single site origin for canonical URLs and account links', () => {
  const parse = (APP_URL) =>
    parseEnv({ APP_URL, MONGODB_URI: 'mongodb://localhost/mb_test', NODE_ENV: 'test' });
  expect(parse('https://shop.example/').env.APP_URL).toBe('https://shop.example');
  for (const value of [
    'https://shop.example/shop',
    'https://shop.example/?query=1',
    'https://shop.example/#test',
    'https://user@shop.example/',
  ]) {
    expect(parse(value).problems).toBeTruthy();
  }
});
