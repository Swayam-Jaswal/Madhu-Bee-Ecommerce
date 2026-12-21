import { env } from '../config/env.js';

// Server-side head tags (spec §16). M1 injects the default tags for every route; product and
// category tags + JSON-LD come in M8. Injected tags carry data-server-head so the client removes
// them on start-up and React 19's own <title>/<meta> take over in the browser.

const DEFAULT_TITLE = 'Madhu-Bee — pure Himalayan beeswax candles';
// [EDIT] default description
const DEFAULT_DESCRIPTION =
  'Pure Himalayan beeswax candles, hand-poured in small batches. Pillars, jars, tealights, tapers and gift sets, delivered across India.';

export function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function renderHead({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESCRIPTION,
  path = '/',
  image,
  type = 'website',
  noindex = false,
} = {}) {
  const url = new URL(path, env.APP_URL).href;
  const img = image ?? new URL('/og-default.png', env.APP_URL).href;
  const tags = [
    `<title data-server-head>${escapeAttr(title)}</title>`,
    `<meta data-server-head name="description" content="${escapeAttr(description)}">`,
    `<link data-server-head rel="canonical" href="${escapeAttr(url)}">`,
    `<meta data-server-head property="og:site_name" content="Madhu-Bee">`,
    `<meta data-server-head property="og:title" content="${escapeAttr(title)}">`,
    `<meta data-server-head property="og:description" content="${escapeAttr(description)}">`,
    `<meta data-server-head property="og:url" content="${escapeAttr(url)}">`,
    `<meta data-server-head property="og:type" content="${escapeAttr(type)}">`,
    `<meta data-server-head property="og:image" content="${escapeAttr(img)}">`,
    `<meta data-server-head name="twitter:card" content="summary_large_image">`,
  ];
  if (noindex) tags.push('<meta data-server-head name="robots" content="noindex">');
  return tags.join('\n    ');
}

const NOINDEX_SECTIONS = ['/admin', '/account', '/checkout', '/cart', '/order'];

import { Category, Product } from '../models/Commerce.js';
import mongoose from 'mongoose';
const publicPaths = [
  '/',
  '/shop',
  '/about',
  '/candle-care',
  '/contact',
  '/faq',
  '/shipping-policy',
  '/refund-policy',
  '/terms',
  '/privacy-policy',
];
const absolute = (path) => new URL(path, env.APP_ORIGIN).href;
export function seoRoutes(app) {
  app.get('/robots.txt', (_, res) =>
    res
      .type('text/plain')
      .send(
        [
          'User-agent: *',
          ...['/admin', '/account', '/checkout', '/cart', '/api'].map((p) => 'Disallow: ' + p),
          'Sitemap: ' + absolute('/sitemap.xml'),
        ].join('\n'),
      ),
  );
  app.get('/sitemap.xml', async (_, res) => {
    const cats = await Category.find({ isActive: true }, 'slug updatedAt').lean();
    const products = await Product.find(
      { isActive: true, category: mongoose.trusted({ $in: cats.map((c) => c._id) }) },
      'slug updatedAt',
    ).lean();
    const entry = (path, d) =>
      '<url><loc>' +
      escapeAttr(absolute(path)) +
      '</loc>' +
      (d ? '<lastmod>' + d.toISOString() + '</lastmod>' : '') +
      '</url>';
    res
      .type('application/xml')
      .send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          [
            ...publicPaths.map((p) => entry(p)),
            ...cats.map((c) => entry('/shop/' + c.slug, c.updatedAt)),
            ...products.map((p) => entry('/products/' + p.slug, p.updatedAt)),
          ].join('') +
          '</urlset>',
      );
  });
}
export async function headForPath(path) {
  const noindex = NOINDEX_SECTIONS.some((p) => path === p || path.startsWith(p + '/'));
  const missing = {
    status: 404,
    head: renderHead({ title: 'Page not found · Madhu-Bee', noindex: true }),
  };
  if (path.length > 2048 || path.startsWith('//') || path.includes('\\')) return missing;
  const match = path.match(/^\/(shop|products)\/([a-z0-9-]{1,150})\/?$/);
  if (!match) {
    if (
      !publicPaths.includes(path) &&
      !noindex &&
      !/^\/(search|login|signup|complete-signup|forgot-password|reset-password)\/?$/.test(path)
    )
      return missing;
    return {
      status: 200,
      head:
        renderHead({ path, noindex }) +
        (path === '/'
          ? '<link rel="preload" as="image" href="/images/candles/candle-pillar-natural-lit.svg" fetchpriority="high"/>'
          : ''),
    };
  }
  const product = match[1] === 'products';
  const x = await (product ? Product : Category).findOne({ slug: match[2], isActive: true }).lean();
  if (!x || (product && !(await Category.exists({ _id: x.category, isActive: true }))))
    return missing;
  const image = (product ? x.images[0] : x.image)?.url;
  const description =
    x.seoDescription || x.shortDescription || x.description?.slice(0, 160) || DEFAULT_DESCRIPTION;
  let head = renderHead({
    title: x.seoTitle || x.name + ' · Madhu-Bee',
    description,
    path,
    image: image && absolute(image.replace('/image/upload/', '/image/upload/c_fill,w_1200,h_630/')),
    type: product ? 'product' : 'website',
  });
  if (product) {
    const first =
      x.variants.find((v) => v.isActive && v.stock > 0) ?? x.variants.find((v) => v.isActive);
    const hero = (x.images.find((i) => first?.optionValues.includes(i.optionValue)) || x.images[0])
      ?.url;
    if (hero)
      head +=
        '<link rel="preload" as="image" href="' +
        escapeAttr(hero.replace('/image/upload/', '/image/upload/f_auto,q_auto,w_1200/')) +
        '" fetchpriority="high">';
    head +=
      '<link rel="preload" as="fetch" crossorigin="anonymous" href="/api/products/' +
      escapeAttr(x.slug) +
      '">';
    const variants = x.variants.filter((v) => v.isActive);
    const price = (p) => (p / 100).toFixed(2);
    const offers = {
      url: absolute(path),
      priceCurrency: 'INR',
      availability:
        'https://schema.org/' + (variants.some((v) => v.stock) ? 'InStock' : 'OutOfStock'),
      ...(x.priceMin === x.priceMax
        ? { '@type': 'Offer', price: price(x.priceMin) }
        : {
            '@type': 'AggregateOffer',
            lowPrice: price(x.priceMin),
            highPrice: price(x.priceMax),
            offerCount: variants.length,
          }),
    };
    const ld = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: x.name,
      image: x.images.map((i) => absolute(i.url)),
      description,
      brand: { '@type': 'Brand', name: 'Madhu-Bee' },
      sku: variants[0]?.sku,
      offers,
    };
    head +=
      '<script type="application/ld+json" data-server-head>' +
      JSON.stringify(ld).replaceAll('<', '\\u003c') +
      '</script>';
  }
  return { status: 200, head };
}
