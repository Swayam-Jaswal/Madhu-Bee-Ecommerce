// Optional collection import. Existing categories and listings are never overwritten.
import { connectDb, disconnectDb } from '../src/config/db.js';
import { Category, Product } from '../src/models/Commerce.js';
import { product } from '../src/modules/catalog/schemas.js';

const collection = [
  {
    image: 'pillars',
    price: 69900,
    category: 'Pillar candles',
    name: 'Sunflower Pillar',
    alt: 'Two golden pillar candles with raised sunflowers and curling leaves',
    shortDescription: 'A sculpted pillar wrapped in sunflowers, from the base to the rim.',
    description:
      'Layers of petals, tiny seeds and curved leaves give each side a different pattern. Turn the candle to bring a new bloom into view.',
  },
  {
    image: 'spiral',
    price: 34900,
    category: 'Tapers',
    name: 'Meadow Spiral Taper',
    alt: 'Tall twisted tapers with small violet flowers near the base',
    shortDescription: 'A tall spiral taper with a little spray of purple flowers.',
    description:
      'A continuous twist runs up the length of the taper. The lower section is smooth, with a small floral detail against the warm golden wax.',
  },
  {
    image: 'jar',
    category: 'Jar candles',
    name: 'Wildflower Glass Candle',
    alt: 'Clear glass candle with small white and violet flowers on golden wax',
    shortDescription: 'A clear glass jar with a scattering of tiny meadow flowers.',
    description:
      'The simple, straight-sided glass lets the colour of the wax show through. Look down from above to see tiny white and purple blooms around the centre wick.',
  },
];
const slugify = (name) => name.toLowerCase().replaceAll(' ', '-');
try {
  await connectDb();
  await Promise.all([Category.init(), Product.init()]);
  for (const [sortOrder, row] of collection.entries()) {
    const slug = slugify(row.name);
    if (await Product.exists({ slug })) continue;
    const image = { url: '/images/studio/' + row.image + '.webp', publicId: '' };
    const category = await Category.findOneAndUpdate(
      { slug: slugify(row.category) },
      {
        $setOnInsert: {
          name: row.category,
          isActive: true,
          image,
          sortOrder,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { upsert: true, returnDocument: 'after', timestamps: false },
    );
    const price = row.price ?? 0;
    const data = product.parse({
      ...row,
      slug,
      sortOrder,
      category: category.id,
      images: [{ ...image, alt: row.alt }],
      variants: [
        {
          sku: 'MB-' + slug.toUpperCase(),
          price,
          mrp: price,
          stock: price ? 8 : 0,
          weightGrams: 0,
        },
      ],
      specs: { waxType: 'Beeswax' },
      comingSoon: !price,
      isSample: !!price,
      isActive: true,
      isFeatured: true,
    });
    await Product.create(data);
    console.log('Added preview listing', slug);
  }
} catch (error) {
  console.error('Collection import failed', error.name, error.code ?? '');
  process.exitCode = 1;
} finally {
  await disconnectDb();
}
