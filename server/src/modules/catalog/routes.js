import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { v2 as cloud } from 'cloudinary';
import { Category, Product, Coupon, Order, colorIndex } from '../../models/Commerce.js';
import { env } from '../../config/env.js';
import { validate } from '../../middleware/validate.js';
import { loadSessionUser } from '../../middleware/requireAuth.js';
import { getSettings } from '../../services/settings.js';
import { AppError } from '../../utils/AppError.js';
import { category, product, coupon, page, params, slug, text, id } from './schemas.js';
const { trusted } = mongoose;
export function found(value) {
  if (!value) throw new AppError(404, 'NOT_FOUND', 'We couldn’t find that record.');
  return value;
}
export function dto({ _id, __v, updatedBy: _by, ...data }) {
  return { ...data, id: String(_id), version: __v };
}
export const matchText = (q) => new RegExp(RegExp.escape(q), 'i');
export async function list(
  Model,
  filter,
  { page, limit = 20 },
  sort = { createdAt: -1 },
  projection,
) {
  const [items, total] = await Promise.all([
    Model.find(filter, projection)
      .sort({ ...sort, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Model.countDocuments(filter),
  ]);
  return { items: items.map(dto), total, page, limit, totalPages: Math.ceil(total / limit) };
}
const swatches = (p) =>
  (p.options[colorIndex(p)]?.values ?? []).filter((x) =>
    p.colorValues.includes(x.value.toLowerCase()),
  );
const discount = (price, mrp) => (mrp ? Math.round(((mrp - price) * 100) / mrp) : 0);
function card(p, cats) {
  const { slug, name, priceMin, priceMax, mrpAtMin } = p;
  const variants = p.variants.filter((v) => v.isActive);
  const cat = cats.find((c) => String(c._id) === String(p.category));
  const images = p.images.map(({ url, alt }) => ({ url, alt }));
  return {
    id: p.id ?? String(p._id),
    slug,
    name,
    category: { slug: cat.slug, name: cat.name },
    priceMin,
    priceMax,
    mrpAtMin,
    image: images[0],
    hoverImage: images[1],
    discountPercent: discount(priceMin, mrpAtMin),
    swatches: swatches(p).slice(0, 6),
    swatchCount: swatches(p).length,
    inStock: variants.some((v) => v.stock > 0),
    quickAddVariantId: variants.length === 1 ? variants[0]._id : null,
  };
}
const sorts = {
  featured: { isFeatured: -1, sortOrder: 1, createdAt: -1 },
  newest: { createdAt: -1 },
  bestselling: { soldCount: -1 },
  price_asc: { priceMin: 1 },
  price_desc: { priceMin: -1 },
};
const price = z.coerce.number().int().min(0).max(1000000).optional();
const filters = z.object({
  page,
  limit: z.coerce.number().int().min(1).max(48).default(24),
  category: slug.optional(),
  color: text(500).optional(),
  q: text(60, 2).optional(),
  sort: z.enum(Object.keys(sorts)).optional(),
  minPrice: price,
  maxPrice: price,
  underPrice: price,
  inStock: z.literal('1').optional(),
  featured: z.literal('1').optional(),
});
export const catalog = Router();
catalog.get('/categories', async (_, res) =>
  res.json(
    (
      await Category.find({ isActive: true }, 'slug name description image')
        .sort({ sortOrder: 1 })
        .lean()
    ).map(dto),
  ),
);
catalog.get('/products', validate({ query: filters }), async ({ valid: { query: q } }, res) => {
  const cats = await Category.find(
    { isActive: true, ...(q.category && { slug: q.category }) },
    'slug name',
  ).lean();
  const filter = { isActive: true, category: trusted({ $in: cats.map((c) => c._id) }) };
  if (q.featured) filter.isFeatured = true;
  if (q.q) filter.$text = trusted({ $search: q.q });
  if (q.inStock) filter.variants = trusted({ $elemMatch: { isActive: true, stock: { $gt: 0 } } });
  if (q.minPrice != null || q.maxPrice != null)
    filter.priceMin = trusted({
      ...(q.minPrice != null && { $gte: q.minPrice * 100 }),
      ...(q.maxPrice != null && { $lte: q.maxPrice * 100 }),
    });
  if (q.underPrice != null) filter.priceMin = trusted({ $lt: q.underPrice * 100 });
  const facets = await Product.aggregate([
    { $match: filter },
    { $unwind: '$options' },
    { $match: { 'options.name': /^colou?r$/i } },
    { $unwind: '$options.values' },
    { $match: { $expr: { $in: [{ $toLower: '$options.values.value' }, '$colorValues'] } } },
    {
      $group: { _id: { $toLower: '$options.values.value' }, color: { $first: '$options.values' } },
    },
    { $sort: { _id: -1 } },
  ]);
  if (q.color) filter.colorValues = trusted({ $in: q.color.toLowerCase().split(',') });
  const result = await list(
    Product,
    filter,
    q,
    sorts[q.sort] ?? (q.q ? { score: { $meta: 'textScore' } } : sorts.featured),
  );
  res.json({
    ...result,
    items: result.items.map((p) => card(p, cats)),
    facets: { colors: facets.map((x) => x.color) },
  });
});
catalog.get(
  '/products/:slug',
  validate({ params: z.object({ slug }), query: z.object({ preview: z.literal('1').optional() }) }),
  async (req, res) => {
    const preview = req.valid.query.preview && (await loadSessionUser(req, res))?.role === 'admin';
    const active = preview ? {} : { isActive: true };
    const p = found(await Product.findOne({ ...req.valid.params, ...active }).lean());
    const cat = found(await Category.findOne({ _id: p.category, ...active }).lean());
    const related = cat.isActive
      ? await Product.find({ category: p.category, isActive: true, _id: trusted({ $ne: p._id }) })
          .limit(4)
          .lean()
      : [];
    const limit = (await getSettings()).inventory.lowStockThreshold;
    const {
      options,
      description,
      genericName,
      specs,
      highlights,
      shortDescription,
      countryOfOrigin,
      seoTitle,
      seoDescription,
    } = p;
    res.json({
      ...card(p, [cat]),
      options,
      description,
      genericName,
      specs,
      highlights,
      shortDescription,
      countryOfOrigin,
      seoTitle,
      seoDescription,
      images: p.images.map(({ url, alt, optionValue }) => ({ url, alt, optionValue })),
      variants: p.variants
        .filter((v) => v.isActive)
        .map(({ _id, stock, isActive: _active, ...v }) => ({
          ...v,
          id: _id,
          inStock: stock > 0,
          maxQty: Math.min(stock, 10),
          stockLeft: stock <= limit ? stock : null,
          discountPercent: discount(v.price, v.mrp),
        })),
      related: related.map((x) => card(x, [cat])),
    });
  },
);
export const management = Router();
cloud.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
});
management.get('/uploads/signature', (_, res) => {
  if (!env.CLOUDINARY_API_SECRET)
    throw new AppError(503, 'UPLOAD_UNAVAILABLE', 'Configure Cloudinary to upload photos.');
  const data = { timestamp: Math.floor(Date.now() / 1000), folder: 'madhu-bee/products' };
  res.set('Cache-Control', 'no-store').json({
    ...data,
    signature: cloud.utils.api_sign_request(data, env.CLOUDINARY_API_SECRET),
    apiKey: env.CLOUDINARY_API_KEY,
    cloudName: env.CLOUDINARY_CLOUD_NAME,
  });
});
async function cleanup(images) {
  for (const { publicId } of images.filter(Boolean)) {
    if (!publicId || !publicId.startsWith('madhu-bee/products/')) continue;
    if (
      !(await Product.exists({ 'images.publicId': publicId })) &&
      !(await Category.exists({ 'image.publicId': publicId })) &&
      !(await mongoose.model('Settings').exists({ 'gst.signatureImage.publicId': publicId }))
    )
      await cloud.uploader.destroy(publicId);
  }
}
const adminFilters = z.object({
  page,
  limit: z.coerce.number().int().positive().max(100).default(20),
  q: text(120).optional(),
  category: id.optional(),
  active: z.enum(['0', '1']).optional(),
  stock: z.enum(['low', 'out']).optional(),
});
for (const [path, Model, body] of [
  ['/products', Product, product],
  ['/categories', Category, category],
  ['/coupons', Coupon, coupon],
]) {
  management.get(path, validate({ query: adminFilters }), async ({ valid: { query: q } }, res) => {
    const f = {};
    if (q.active) f.isActive = q.active === '1';
    if (q.q)
      f.$or = (
        Model === Product ? ['name', 'variants.sku'] : [Model === Coupon ? 'code' : 'name']
      ).map((k) => ({ [k]: matchText(q.q) }));
    if (Model === Product) {
      if (q.category) f.category = q.category;
      if (q.stock)
        f.variants = trusted({
          $elemMatch: {
            isActive: true,
            stock: {
              $lte: q.stock === 'out' ? 0 : (await getSettings()).inventory.lowStockThreshold,
            },
          },
        });
    }
    const data = await list(Model, f, q, Model === Category ? { sortOrder: 1 } : { createdAt: -1 });
    if (Model === Category)
      await Promise.all(
        data.items.map(async (c) => {
          c.productCount = await Product.countDocuments({ category: c.id });
        }),
      );
    res.json(data);
  });
  management.get(path + '/:id', validate({ params }), async (req, res) =>
    res.json(dto(found(await Model.findById(req.valid.params.id).lean()))),
  );
  for (const method of ['post', 'put'])
    management[method](
      path + (method === 'put' ? '/:id' : ''),
      validate({ body, params: method === 'put' ? params : undefined }),
      async (req, res) => {
        const data = req.valid.body;
        const doc = req.valid.params
          ? found(await Model.findById(req.valid.params.id))
          : new Model();
        const old = doc.images?.slice() ?? [doc.image];
        if (Model === Product) {
          found(await Category.exists({ _id: data.category }));
          if (data.version != null && doc.__v !== data.version)
            throw new AppError(409, 'STALE', 'Product changed. Reload before saving.');
          for (const v of data.variants)
            if (v._id && !doc.variants.id(v._id))
              throw new AppError(400, 'INVALID_ID', 'Unknown variant');
          for (const v of doc.variants) {
            if (
              !data.variants.some((x) => x._id === String(v._id)) &&
              (await Order.exists({ 'items.variantId': v._id }))
            )
              data.variants.push({ ...v.toObject(), retired: true, isActive: false });
          }
          if (new Set(data.variants.map((v) => v.sku)).size !== data.variants.length)
            throw new AppError(409, 'SKU_TAKEN', 'SKU already used');
        }
        if (
          Model === Coupon &&
          !doc.isNew &&
          data.code !== doc.code &&
          (await Order.exists({ 'coupon.code': doc.code }))
        )
          throw new AppError(409, 'IN_USE', 'Used codes cannot be renamed.');
        doc.set({ ...data, updatedBy: req.user._id });
        await doc.save();
        const kept = new Set((doc.images ?? [doc.image]).map((i) => i?.publicId));
        cleanup(old.filter((x) => !kept.has(x?.publicId))).catch(() =>
          req.log.warn('Photo cleanup failed'),
        );
        res.status(method === 'post' ? 201 : 200).json(dto(doc.toObject()));
      },
    );
  management.delete(path + '/:id', validate({ params }), async (req, res) => {
    const doc = found(await Model.findById(req.valid.params.id).lean());
    if (Model === Category && (await Product.exists({ category: doc._id })))
      throw new AppError(409, 'CATEGORY_NOT_EMPTY', 'Move or delete its products first');
    if (Model === Product && (await Order.exists({ 'items.product': doc._id })))
      throw new AppError(409, 'IN_USE', 'This product has orders — unpublish it instead');
    if (Model === Coupon && (doc.usedCount || (await Order.exists({ 'coupon.code': doc.code }))))
      throw new AppError(409, 'IN_USE', 'Deactivate this code instead');
    await Model.deleteOne({ _id: doc._id });
    cleanup(doc.images ?? [doc.image]).catch(() => req.log.warn('Photo cleanup failed'));
    res.sendStatus(204);
  });
}
management.patch(
  '/products/:id/publish',
  validate({ params, body: z.object({ isActive: z.boolean() }) }),
  async (req, res) => {
    const doc = found(await Product.findById(req.valid.params.id));
    doc.isActive = req.valid.body.isActive;
    if (doc.isActive && (!doc.images.length || !doc.variants.some((v) => v.isActive)))
      throw new AppError(400, 'VALIDATION_ERROR', 'Add a photo and an active variant to publish');
    doc.updatedBy = req.user._id;
    await doc.save();
    res.json(dto(doc.toObject()));
  },
);
management.post('/products/:id/duplicate', validate({ params }), async (req, res) => {
  const data = dto(found(await Product.findById(req.valid.params.id).lean()));
  let suffix = '-copy',
    n = 1;
  while (await Product.exists({ slug: data.slug.slice(0, 140) + suffix })) suffix = '-copy-' + ++n;
  const variants = data.variants
    .filter((v) => !v.retired)
    .map(({ _id, ...v }, i) => ({
      ...v,
      sku:
        (v.sku.length + suffix.length <= 32 ? v.sku : v.sku.slice(0, 18) + '-' + i) +
        suffix.toUpperCase(),
    }));
  const doc = await Product.create({
    ...data,
    variants,
    name: data.name.slice(0, 113) + ' (copy)',
    slug: data.slug.slice(0, 140) + suffix,
    isActive: false,
    soldCount: 0,
    createdAt: new Date(),
    updatedBy: req.user._id,
  });
  res.status(201).json(dto(doc.toObject()));
});
