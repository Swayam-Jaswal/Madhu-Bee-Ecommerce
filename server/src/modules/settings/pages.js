import mongoose from 'mongoose';
import { z } from 'zod';
import { defaults, pages } from '../../../../shared/pages.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';

const Page = mongoose.model(
  'StorePage',
  new mongoose.Schema(
    {
      _id: String,
      values: Object,
      version: Number,
      updatedBy: mongoose.Schema.Types.ObjectId,
    },
    { timestamps: true, versionKey: false },
  ),
);

const params = z.object({ page: z.enum(Object.keys(pages)) });
const schemas = Object.fromEntries(
  Object.entries(pages).map(([name, page]) => [
    name,
    z.strictObject(
      Object.fromEntries(
        Object.entries(page.fields).map(([key, field]) => [
          key,
          field.image
            ? z.literal(field.value).or(z.string().regex(/^\/api\/media\/[a-f0-9-]{36}\.webp$/))
            : z.string().trim().min(1).max(field.max),
        ]),
      ),
    ),
  ]),
);

function dto(name, doc) {
  return {
    version: doc?.version ?? 0,
    updatedAt: doc?.updatedAt ?? null,
    values: { ...defaults(name), ...doc?.values },
  };
}

export const readPage = [
  validate({ params }),
  async (req, res) => {
    const { page } = req.valid.params;
    res.json(dto(page, await Page.findById(page).lean()));
  },
];

export const updatePage = [
  validate({ params, body: z.object({ version: z.int().nonnegative(), values: z.unknown() }) }),
  async (req, res) => {
    const { page } = req.valid.params;
    const { version } = req.valid.body;
    const values = schemas[page].parse(req.valid.body.values);
    // Match the version the editor actually saw, including concurrent first edits.
    let doc;
    try {
      doc = await Page.findOneAndUpdate(
        { _id: page, version },
        { $set: { values, updatedBy: req.user._id }, $inc: { version: 1 } },
        { upsert: version === 0, returnDocument: 'after' },
      ).lean();
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
    if (!doc)
      throw new AppError(
        409,
        'STALE',
        'This page changed in another window. Copy your edits and reload.',
      );
    res.json(dto(page, doc));
  },
];
