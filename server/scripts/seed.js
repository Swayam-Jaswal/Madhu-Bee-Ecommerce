import { env } from '../src/config/env.js';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { getSettings } from '../src/services/settings.js';
import { Category, Product, Coupon } from '../src/models/Commerce.js';
import { product } from '../src/modules/catalog/schemas.js';
if (env.NODE_ENV !== 'development') throw Error('Development only');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const photo = (kind, tone = 'natural', lit = 'lit') => ({
  url: '/images/candles/candle-' + kind + '-' + tone + '-' + lit + '.svg',
  publicId: '',
});
const colors = ['Natural', 'Ivory'];
const categories = ['Pillar candles', 'Jar candles', 'Tealights', 'Tapers', 'Gift sets'];
const kinds = ['pillar', 'jar', 'tealight', 'taper', 'giftset'];
// [EDIT] Samples from the hand-off. Existing catalog entries are never overwritten.
const rows = [
  [
    'Classic Honeycomb Pillar',
    0,
    { Color: colors, Size: ['Small', 'Medium', 'Large'] },
    [
      [549, 599, 14, 250],
      [799, 849, 8, 400],
      [1099, 1199, 3, 600],
    ],
  ],
  [
    'Himalayan Glow Jar Candle',
    1,
    { Size: ['150 g', '300 g'] },
    [
      [699, 699, 12, 150],
      [1199, 1299, 7, 300],
    ],
  ],
  [
    'Hand-dipped Tapers',
    3,
    { Color: colors, Pack: ['Pair', 'Set of 4'] },
    [
      [449, 499, 10, 120],
      [849, 899, 5, 240],
    ],
  ],
  ['Gift Set — Pillar & Tealights', 4, {}, [[1499, 1699, 6, 650]]],
  [
    'Pure Beeswax Tealights',
    2,
    { Pack: ['Pack of 6', 'Pack of 12', 'Pack of 24'] },
    [
      [399, 399, 40, 90],
      [699, 749, 22, 180],
      [1299, 1399, 0, 360],
    ],
  ],
  ['Ivory Pillar', 0, {}, [[699, 749, 5, 300]]],
];
try {
  await connectDb();
  await getSettings();
  const cats = [];
  for (const [sortOrder, name] of categories.entries()) {
    cats.push(
      (await Category.findOne({ slug: slug(name) })) ??
        (await Category.create({
          name,
          sortOrder,
          slug: slug(name),
          image: photo(kinds[sortOrder], sortOrder === 3 ? 'ivory' : 'natural'),
          description: 'Pure Himalayan beeswax, hand-poured in small batches.',
        })),
    );
  }
  for (const [sortOrder, [name, index, opts, prices]] of rows.entries()) {
    if (await Product.exists({ slug: slug(name) })) continue;
    const options = Object.entries(opts).map(([name, values]) => ({
      name,
      values: values.map((value) => ({
        value,
        swatch: name === 'Color' ? (value === 'Natural' ? '#E3B04B' : '#F3EBDD') : null,
      })),
    }));
    const variants = Object.values(opts)
      .reduce((a, b) => a.flatMap((row) => b.map((v) => [...row, v])), [[]])
      .map((optionValues, i) => {
        const [price, mrp, stock, weightGrams] = prices[i % prices.length];
        return {
          sku: 'MB-' + sortOrder + '-' + i,
          optionValues,
          price: price * 100,
          mrp: mrp * 100,
          stock,
          weightGrams,
          burnTimeHours: Math.round(weightGrams / 10),
          dimensions: weightGrams === 400 ? '7 × 10 cm' : null,
        };
      });
    const images = (
      opts.Color
        ? index === 3
          ? [...colors].reverse()
          : colors
        : [sortOrder === 5 ? 'Ivory' : 'Natural']
    ).flatMap((tone) =>
      ['lit', 'unlit'].map((lit) => ({
        ...photo(kinds[index], tone.toLowerCase(), lit),
        alt: name + ' · ' + tone + ' · ' + lit,
        optionValue: opts.Color ? tone : null,
      })),
    );
    await Product.create(
      product.parse({
        name,
        slug: slug(name),
        category: String(cats[index]._id),
        options,
        variants,
        images,
        sortOrder,
        isFeatured: sortOrder < 4,
        isActive: true,
        tags: ['honey', 'beeswax'],
        shortDescription:
          'Pure Himalayan beeswax, hand-poured in small batches. A warm, steady glow and a soft scent of honey.',
        description:
          'Our candles are made with pure beeswax from Himalayan hives. We melt, filter and pour each batch by hand.',
        highlights: [
          '100% pure Himalayan beeswax',
          'Cotton wick',
          'Natural honey aroma',
          'Hand-poured in small batches',
        ],
        specs: {
          wick: 'Cotton',
          scent: 'Natural honey',
          care: 'Trim the wick before each burn. Never leave a burning candle unattended.',
        },
      }),
    );
  }
  for (const data of [
    {
      code: 'WELCOME10',
      description: '10% off your first order',
      type: 'percent',
      value: 10,
      maxDiscount: 20000,
      firstOrderOnly: true,
    },
    {
      code: 'HELLO100',
      description: '₹100 off orders above ₹999',
      type: 'flat',
      value: 10000,
      minSubtotal: 99900,
    },
    {
      code: 'FREESHIP',
      description: 'Free shipping on orders above ₹499',
      type: 'free_shipping',
      value: 0,
      minSubtotal: 49900,
    },
  ])
    if (!(await Coupon.exists({ code: data.code }))) await Coupon.create(data);
  console.log('Development catalog ready');
} finally {
  await disconnectDb();
}
