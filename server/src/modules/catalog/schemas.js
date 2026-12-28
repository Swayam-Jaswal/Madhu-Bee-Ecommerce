import { z } from 'zod';
import { photoKey, photoURL, signatureKey, signatureURL } from '../../services/media.js';
import { env } from '../../config/env.js';
export const id = z.string().regex(/^[a-f0-9]{24}$/i);
export const params = z.object({ id });
export const text = (n, min = 0) => z.string().trim().min(min).max(n);
export const slug = text(150, 1).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const page = z.coerce.number().int().min(1).max(100000).default(1);
export const amount = z.int().min(0).max(100000000);
const imageRef = z.object({ url: text(300, 1), publicId: text(100) });
export const photo = imageRef.refine(
  ({ url, publicId }) =>
    (photoKey.test(publicId) && url === photoURL(publicId)) ||
    (!publicId && /^\/images\/studio\/(pillars|spiral|jar|collection)\.webp$/.test(url)) ||
    (!env.isProd && !publicId && /^\/images\/candles\/[\w-]+\.svg$/.test(url)),
  'Upload a store photo',
);
export const signatureImage = imageRef.refine(
  ({ url, publicId }) => signatureKey.test(publicId) && url === signatureURL(publicId),
  'Upload a signature',
);
const common = { slug, sortOrder: z.int().default(0), isActive: z.boolean() };
export const category = z.object({
  ...common,
  name: text(40, 2),
  description: text(300).default(''),
  image: photo.nullish(),
  isActive: z.boolean().default(true),
});
const unique = (xs) => new Set(xs.map((x) => x.toLowerCase())).size === xs.length;
const variant = z
  .object({
    _id: id.optional(),
    sku: text(32, 3)
      .toUpperCase()
      .regex(/^[A-Z0-9-]+$/),
    optionValues: z.array(text(30, 1)).max(3).default([]),
    price: amount,
    mrp: amount,
    stock: z.int().nonnegative(),
    weightGrams: z.int().nonnegative(),
    burnTimeHours: z.number().positive().nullish(),
    dimensions: text(100).nullish(),
    isActive: z.boolean().default(true),
  })
  .refine((v) => v.mrp >= v.price, { message: 'MRP must be at least the price', path: ['mrp'] });
export const product = z
  .object({
    ...common,
    name: text(120, 2),
    category: id,
    packSize: z.int().min(1).max(1000).default(1),
    genericName: text(120, 1).default('Beeswax candle'),
    shortDescription: text(200).default(''),
    description: text(5000).default(''),
    highlights: z.array(text(80, 1)).max(6).default([]),
    options: z
      .array(
        z.object({
          name: text(20, 1),
          values: z
            .array(
              z.object({
                value: text(30, 1),
                swatch: z
                  .string()
                  .regex(/^#[0-9a-f]{6}$/i)
                  .nullish(),
              }),
            )
            .min(1)
            .refine((xs) => unique(xs.map((x) => x.value)), 'Duplicate value'),
        }),
      )
      .max(3)
      .default([]),
    variants: z.array(variant).min(1),
    images: z
      .array(photo.safeExtend({ alt: text(120, 1), optionValue: text(30).nullish() }))
      .max(12)
      .default([]),
    specs: z
      .object({
        waxType: text(100).default('100% pure Himalayan beeswax'),
        wick: text(100).optional(),
        scent: text(100).optional(),
        burnTimeHours: z.number().positive().nullish(),
        dimensions: text(100).optional(),
        care: text(2000).optional(),
      })
      .prefault({}),
    tags: z.array(text(50, 1)).max(10).default([]),
    countryOfOrigin: text(80, 1).default('India'),
    hsnCode: text(8, 4).regex(/^\d+$/).default('3406'),
    gstRate: z.int().min(0).max(100).default(5),
    isActive: z.boolean().default(false),
    isSample: z.boolean().optional(),
    comingSoon: z.boolean().default(false),
    isFeatured: z.boolean().default(false),
    seoTitle: text(70).default(''),
    seoDescription: text(160).default(''),
    version: z.int().optional(),
  })
  .superRefine(({ variants, options, images, isActive, comingSoon, isSample }, ctx) => {
    const check = (ok, message, path) => {
      if (!ok) ctx.addIssue({ code: 'custom', message, path });
    };
    variants.forEach((v, i) => {
      if (comingSoon) {
        check(v.stock === 0, 'Set stock to zero for coming soon products', [
          'variants',
          i,
          'stock',
        ]);
      } else {
        check(v.price >= 100, 'Enter a selling price of at least ₹1', ['variants', i, 'price']);
        if (!isSample)
          check(v.weightGrams > 0, 'Enter the weight in grams', ['variants', i, 'weightGrams']);
      }
    });
    check(unique(options.map((o) => o.name.replace(/^colour$/i, 'Color'))), 'Duplicate option', [
      'options',
    ]);
    check(unique(variants.map((v) => v.sku)), 'SKU already used', ['variants']);
    check(unique(variants.filter((v) => v._id).map((v) => v._id)), 'Duplicate variant ID', [
      'variants',
    ]);
    check(unique(variants.map((v) => JSON.stringify(v.optionValues))), 'Duplicate combination', [
      'variants',
    ]);
    variants.forEach((v, i) =>
      check(
        v.optionValues.length === options.length &&
          options.every((o, j) => o.values.some((x) => x.value === v.optionValues[j])),
        'Generate variants for these options',
        ['variants', i],
      ),
    );
    check(
      !isActive || (images.length && variants.some((v) => v.isActive)),
      'Add a photo and an active variant to publish',
      ['isActive'],
    );
  });
const date = z.coerce.date().nullish();
export const coupon = z
  .object({
    code: text(20, 4)
      .toUpperCase()
      .regex(/^[A-Z0-9]+$/),
    description: text(120).default(''),
    type: z.enum(['percent', 'flat', 'free_shipping']),
    value: amount,
    maxDiscount: amount.min(1).nullish(),
    minSubtotal: amount.default(0),
    startsAt: date,
    endsAt: date,
    usageLimit: z.int().positive().nullish(),
    perUserLimit: z.int().positive().default(1),
    firstOrderOnly: z.boolean().default(false),
    isActive: z.boolean().default(true),
  })
  .refine(
    (c) =>
      c.type === 'percent'
        ? c.value >= 1 && c.value <= 90
        : c.type === 'flat'
          ? c.value >= 100
          : c.value === 0,
    'Invalid offer amount',
  )
  .refine((c) => !c.startsAt || !c.endsAt || c.endsAt > c.startsAt, 'End must follow start');
export const cart = z.object({
  items: z.array(z.object({ productId: id, variantId: id, qty: z.int().min(1).max(10) })).max(20),
  couponCode: text(20).toUpperCase().nullish(),
});
