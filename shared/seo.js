// Shared by the server HTML response and React route transitions. No database or secrets here.
const brand = 'Madhu-Bee';
export const pages = {
  '/': [
    'Madhu-Bee — pure Himalayan beeswax candles',
    'Shop hand-poured Himalayan beeswax candles, from honeycomb pillars and jars to tapers, tealights and gift sets. Delivery across India.',
  ],
  '/shop': [
    'All candles',
    'Explore our full range of Himalayan beeswax candles. Compare prices, colours and sizes and see which candles are in stock.',
  ],
  '/about': [
    'Our story',
    'Meet Madhu-Bee and discover how we turn wax from Himalayan hives into small batches of hand-poured candles.',
  ],
  '/candle-care': [
    'Candle care guide',
    'Learn how to trim the wick, prepare for the first burn and care for your beeswax pillars, tapers and jar candles.',
  ],
  '/contact': [
    'Contact',
    'Contact Madhu-Bee for help with candle selection, your order, delivery or product care.',
  ],
  '/faq': [
    'FAQ',
    'Find answers about our beeswax candles, burn times, payments, shipping and returns.',
  ],
  '/shipping-policy': [
    'Shipping policy',
    'Check shipping charges, dispatch times, tracking and delivery information for Madhu-Bee orders in India.',
  ],
  '/refund-policy': [
    'Refund & cancellation policy',
    'Read when you can cancel an order, how to report damaged items and how Madhu-Bee handles refunds.',
  ],
  '/privacy-policy': [
    'Privacy policy',
    'Learn how Madhu-Bee handles your account, order and contact information and how to reach us about privacy.',
  ],
  '/terms': [
    'Terms of service',
    'Read the terms for using the Madhu-Bee store, placing orders and buying our candles.',
  ],
};
const optionTypes = {
  color: 'color',
  colour: 'color',
  size: 'size',
  material: 'material',
  pattern: 'pattern',
};
function productSchema(p, url, description, origin) {
  const variants = p.variants.filter((v) => v.isActive !== false);
  if (!variants.length) return;
  const images = p.images.map((i) => new URL(i.url, origin).href);
  const common = {
    name: p.name,
    description,
    brand: { '@type': 'Brand', name: brand },
    image: images,
    url,
  };
  const properties = p.options.map((o) =>
    Object.hasOwn(optionTypes, o.name.toLowerCase()) ? optionTypes[o.name.toLowerCase()] : null,
  );
  function item(v) {
    const variantUrl = variants.length === 1 ? url : url + '?variant=' + (v.id ?? v._id);
    const selected = p.images.findIndex((i) => v.optionValues.includes(i.optionValue));
    const attributes = Object.fromEntries(
      properties.flatMap((key, i) => (key ? [[key, v.optionValues[i]]] : [])),
    );
    return {
      '@type': 'Product',
      ...common,
      ...attributes,
      name: [p.name, ...v.optionValues].join(' · '),
      image: selected < 0 ? images : [images[selected], ...images.filter((_, i) => i !== selected)],
      sku: v.sku,
      url: variantUrl,
      offers: {
        '@type': 'Offer',
        url: variantUrl,
        priceCurrency: 'INR',
        price: (v.price / 100).toFixed(2),
        availability:
          'https://schema.org/' + ((v.inStock ?? v.stock > 0) ? 'InStock' : 'OutOfStock'),
      },
    };
  }
  const context = { '@context': 'https://schema.org' };
  if (variants.length === 1) return { ...context, ...item(variants[0]) };
  const variesBy = properties.filter(Boolean).map((x) => 'https://schema.org/' + x);
  return {
    ...context,
    '@type': 'ProductGroup',
    ...common,
    productGroupID: String(p.id ?? p._id),
    ...(variesBy.length && { variesBy }),
    hasVariant: variants.map(item),
  };
}

export function pageMetadata(
  origin,
  path,
  { product, category, title, description, noindex = false } = {},
) {
  const route = path.replace(/\/+$/, '') || '/';
  const page = pages[route];
  const record = product || category;
  const label = product?.seoTitle || record?.name || page?.[0] || title || brand;
  const full = label === brand || label.includes(brand) ? label : label + ' · ' + brand;
  const text =
    product?.seoDescription ||
    product?.shortDescription ||
    record?.description?.slice(0, 160) ||
    (record &&
      record.name +
        ' from Madhu-Bee. Explore handmade Himalayan beeswax candles and delivery across India.') ||
    page?.[1] ||
    description ||
    pages['/'][1];
  const privatePage = noindex || !!product?.isSample || !(page || record);
  const canonical = product
    ? '/products/' + product.slug
    : category
      ? '/shop/' + category.slug
      : route;
  const url = privatePage ? undefined : new URL(canonical, origin).href;
  const image = product?.images[0]?.url || category?.image?.url || '/og-default.png';
  const schema =
    url && product && !product.comingSoon ? productSchema(product, url, text, origin) : undefined;
  return {
    title: full,
    description: text,
    url,
    noindex: privatePage,
    type: product ? 'product' : 'website',
    image: new URL(image, origin).href,
    json: schema && JSON.stringify(schema).replaceAll('<', '\\u003c'),
  };
}
