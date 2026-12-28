import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Category, Product } from '../models/Commerce.js';
import { pageMetadata, pages } from '../../../shared/seo.js';

const absolute = (path) => new URL(path, env.APP_ORIGIN).href;
export function escapeAttr(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function renderHead(meta) {
  const { title, description, url, image, type, noindex, json } = meta;
  const tags = [
    '<title data-server-head>' + escapeAttr(title) + '</title>',
    '<meta data-server-head name="description" content="' + escapeAttr(description) + '">',
  ];
  if (noindex)
    return tags.concat('<meta data-server-head name="robots" content="noindex">').join('\n');
  tags.push('<link data-server-head rel="canonical" href="' + escapeAttr(url) + '">');
  for (const [key, value] of Object.entries({
    site_name: 'Madhu-Bee',
    title,
    description,
    url,
    type,
    image,
  })) {
    tags.push(
      '<meta data-server-head property="og:' + key + '" content="' + escapeAttr(value) + '">',
    );
  }
  tags.push('<meta data-server-head name="twitter:card" content="summary_large_image">');
  if (json) tags.push('<script type="application/ld+json" data-server-head>' + json + '</script>');
  return tags.join('\n    ');
}

export function seoRoutes(app) {
  app.get('/robots.txt', (_, res) =>
    res.type('text/plain').send(
      [
        'User-agent: *',
        ...['/admin', '/account', '/checkout', '/cart', '/api'].map((path) => 'Disallow: ' + path),
        // Public image and catalog requests are needed to render the storefront.
        ...['/api/media/', '/api/products', '/api/categories', '/api/settings/public'].map(
          (path) => 'Allow: ' + path,
        ),
        'Sitemap: ' + absolute('/sitemap.xml'),
      ].join('\n'),
    ),
  );
  app.get('/sitemap.xml', async (_, res) => {
    const cats = await Category.find({ isActive: true }, 'slug updatedAt image.url').lean();
    const products = await Product.find(
      { isActive: true, category: mongoose.trusted({ $in: cats.map((c) => c._id) }) },
      'slug updatedAt images.url',
    ).lean();
    const entry = (path, d, images = []) =>
      '<url><loc>' +
      escapeAttr(absolute(path)) +
      '</loc>' +
      (d ? '<lastmod>' + d.toISOString() + '</lastmod>' : '') +
      images
        .filter((i) => i?.url)
        .map(
          (i) =>
            '<image:image><image:loc>' + escapeAttr(absolute(i.url)) + '</image:loc></image:image>',
        )
        .join('') +
      '</url>';
    res
      .type('application/xml')
      .send(
        '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' +
          [
            ...Object.keys(pages).map((path) => entry(path)),
            ...cats.map((c) => entry('/shop/' + c.slug, c.updatedAt, [c.image])),
            ...products.map((p) => entry('/products/' + p.slug, p.updatedAt, p.images)),
          ].join('') +
          '</urlset>',
      );
  });
}

const privatePath =
  /^\/(admin|account|checkout|cart|order)(\/|$)|^\/(search|login|signup|complete-signup|forgot-password|reset-password)\/?$/;
export async function headForPath(path, preview = false) {
  const response = (props = {}, status = 200) => {
    const meta = pageMetadata(
      env.APP_ORIGIN,
      path,
      env.STOREFRONT_PREVIEW ? { ...props, noindex: true } : props,
    );
    return { status, noindex: meta.noindex, head: renderHead(meta) };
  };
  const missing = () => response({ title: 'Page not found', noindex: true }, 404);
  if (path.length > 2048 || path.startsWith('//') || path.includes('\\')) return missing();
  if (privatePath.test(path)) return response({ noindex: true });
  if (Object.hasOwn(pages, path)) {
    const data = response();
    if (path === '/')
      data.head +=
        '<link rel="preload" as="image" href="/images/candles/candle-pillar-natural-lit.svg" fetchpriority="high">';
    return data;
  }
  const match = path.match(/^\/(shop|products)\/([a-z0-9-]{1,150})\/?$/);
  if (!match) return missing();
  const query = { slug: match[2], isActive: true };
  if (match[1] === 'shop') {
    const category = await Category.findOne(query).lean();
    return category ? response({ category }) : missing();
  }
  const product = await Product.findOne(query).lean();
  if (!product || !(await Category.exists({ _id: product.category, isActive: true })))
    return missing();
  const data = response({ product, noindex: preview });
  if (preview) return data;
  const first =
    product.variants.find((v) => v.isActive && v.stock > 0) ??
    product.variants.find((v) => v.isActive);
  const hero = (
    product.images.find((i) => first?.optionValues.includes(i.optionValue)) || product.images[0]
  )?.url;
  if (hero) {
    const responsive = hero.startsWith('/api/media/')
      ? ' imagesrcset="' +
        escapeAttr(hero.replace('.webp', '-480.webp') + ' 480w, ' + hero + ' 1600w') +
        '" imagesizes="(max-width: 767px) 100vw, 640px"'
      : '';
    data.head +=
      '<link rel="preload" as="image" href="' +
      escapeAttr(hero) +
      '"' +
      responsive +
      ' fetchpriority="high">';
  }
  data.head +=
    '<link rel="preload" as="fetch" crossorigin="anonymous" href="/api/products/' +
    escapeAttr(product.slug) +
    '">';
  return data;
}
