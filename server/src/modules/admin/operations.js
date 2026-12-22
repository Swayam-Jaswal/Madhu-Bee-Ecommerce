import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { User, toAddressDto } from '../../models/User.js';
import { Order, Counter } from '../../models/Commerce.js';
import { Settings } from '../../models/Settings.js';
import { clearSettingsCache, getSettings } from '../../services/settings.js';
import { validate } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import {
  GSTIN_RE,
  PHONE_RE,
  PINCODE_RE,
  stateCodeFor,
  STATE_NAMES,
} from '../../config/constants.js';
import { signOutEverywhere } from '../../middleware/session.js';
import { amount, signatureImage, page, params, text } from '../catalog/schemas.js';
import { dto, found, list, matchText } from '../catalog/routes.js';
export const ops = Router();
const email = z.email().toLowerCase();
const empty = z.literal('');
const phone = z.string().regex(PHONE_RE).or(empty);
const contact = { name: text(100), email: email.or(empty), phone };
const address = z
  .object({
    line1: text(120),
    line2: text(120),
    city: text(60),
    state: z.enum(STATE_NAMES).or(empty),
    pincode: z.string().regex(PINCODE_RE).or(empty),
  })
  .transform((a) => ({ ...a, stateCode: stateCodeFor(a.state) || '' }));
const link = z.url({ protocol: /^https$/ }).or(empty);
const settings = z
  .object({
    store: z.object({
      ...contact,
      name: text(80, 1),
      tagline: text(150),
      legalName: text(150),
      address,
      grievanceOfficer: z.object(contact),
    }),
    shipping: z.object({
      flatFee: amount,
      freeAbove: amount,
      dispatchText: text(200),
      deliveryText: text(200),
    }),
    gst: z.object({
      enabled: z.boolean(),
      gstin: text(15).toUpperCase(),
      legalName: text(150),
      defaultRate: z.int().min(0).max(100),
      defaultHsn: text(8, 4).regex(/^\d+$/),
      signatureImage: signatureImage.nullable(),
    }),
    storefront: z.object({
      announcement: z.object({
        text: text(200),
        link: link.or(z.string().regex(/^\/(?![/\\])[^\\\s]*$/)),
        isActive: z.boolean(),
      }),
      storeOpen: z.boolean(),
      closedMessage: text(300),
    }),
    inventory: z.object({ lowStockThreshold: z.int().nonnegative() }),
    social: z.object({ instagram: link, facebook: link, whatsapp: phone }),
  })
  .partial();
async function settingsDto() {
  const s = await getSettings();
  const by = s.updatedBy ? await User.findById(s.updatedBy, 'name').lean() : null;
  return { ...dto(s), updatedBy: by?.name };
}
ops.get('/settings', async (_, res) => res.json(await settingsDto()));
ops.put('/settings', validate({ body: settings }), async (req, res) => {
  const data = req.valid.body;
  if (data.gst?.enabled && (!GSTIN_RE.test(data.gst.gstin) || !data.gst.legalName))
    throw new AppError(400, 'GST_INCOMPLETE', 'To turn GST on, add a valid GSTIN and legal name.');
  await getSettings();
  await Settings.updateOne({ _id: 'store' }, { $set: { ...data, updatedBy: req.user._id } });
  clearSettingsCache();
  res.json(await settingsDto());
});
const fields = 'name email phone createdAt lastLoginAt emailVerified isBlocked role';
const customer = { role: 'customer', deletedAt: null };
async function totals(items) {
  const rows = await Order.aggregate([
    {
      $match: {
        user: { $in: items.map((x) => new mongoose.Types.ObjectId(x.id)) },
        status: { $in: ['paid', 'shipped', 'delivered'] },
      },
    },
    { $group: { _id: '$user', spent: { $sum: '$pricing.total' }, orders: { $sum: 1 } } },
  ]);
  return items.map((u) => {
    const r = rows.find((x) => String(x._id) === u.id);
    return { ...u, spent: r?.spent || 0, orders: r?.orders || 0 };
  });
}
ops.get(
  '/customers',
  validate({ query: z.object({ page, q: text(100).optional() }) }),
  async (req, res) => {
    const query = req.valid.query;
    const result = await list(
      User,
      {
        ...customer,
        ...(query.q && {
          $or: ['name', 'email', 'phone'].map((k) => ({ [k]: matchText(query.q) })),
        }),
      },
      query,
      undefined,
      fields,
    );
    res.json({ ...result, items: await totals(result.items) });
  },
);
ops.get('/customers/:id', validate({ params, query: z.object({ page }) }), async (req, res) => {
  const { passwordHash, googleId, addresses, ...u } = found(
    await User.findOne(
      { ...customer, _id: req.valid.params.id },
      fields + ' addresses passwordHash googleId',
    ).lean(),
  );
  const history = await list(
    Order,
    { user: u._id },
    req.valid.query,
    undefined,
    'orderNumber createdAt pricing status',
  );
  res.json({
    ...(await totals([dto(u)]))[0],
    addresses: addresses.map(toAddressDto),
    methods: [googleId && 'Google', passwordHash && 'Email & password'].filter(Boolean),
    history,
  });
});
ops.patch(
  '/customers/:id/block',
  validate({ params, body: z.object({ isBlocked: z.boolean() }) }),
  async (req, res) => {
    const { id } = req.valid.params;
    if (String(req.user._id) === id)
      throw new AppError(409, 'CANNOT_MODIFY_SELF', 'You cannot block yourself.');
    found(await User.findOneAndUpdate({ ...customer, _id: id }, req.valid.body));
    if (req.valid.body.isBlocked) await signOutEverywhere(id);
    res.sendStatus(204);
  },
);
ops.get('/admins', async (_, res) =>
  res.json(
    (
      await User.find(
        { role: mongoose.trusted({ $in: ['admin', 'catalog'] }), deletedAt: null },
        fields,
      ).lean()
    ).map(dto),
  ),
);
ops.post(
  '/admins',
  validate({ body: z.object({ email, role: z.enum(['admin', 'catalog']).default('admin') }) }),
  async (req, res) => {
    const u = await User.findOneAndUpdate(
      {
        email: req.valid.body.email,
        role: 'customer',
        emailVerified: true,
        deletedAt: null,
        isBlocked: false,
      },
      { role: req.valid.body.role },
    );
    if (!u)
      throw new AppError(
        404,
        'NOT_FOUND',
        'Choose a verified customer who does not already have staff access.',
      );
    await signOutEverywhere(u._id);
    res.sendStatus(204);
  },
);
ops.delete('/admins/:id', validate({ params }), async (req, res) => {
  await mongoose.connection.transaction(async (session) => {
    await Counter.updateOne(
      { _id: 'admin-changes' },
      { $inc: { seq: 1 } },
      { upsert: true, session },
    );
    const target = found(await User.findById(req.valid.params.id, 'role').session(session));
    const f = { role: target.role === 'catalog' ? 'catalog' : 'admin', deletedAt: null };
    if (f.role === 'admin' && (await User.countDocuments(f).session(session)) <= 1)
      throw new AppError(409, 'LAST_ADMIN', 'There must be at least one admin.');
    if (String(req.user._id) === req.valid.params.id)
      throw new AppError(409, 'CANNOT_MODIFY_SELF', 'You cannot demote yourself.');
    found(
      await User.findOneAndUpdate(
        { ...f, _id: req.valid.params.id },
        { role: 'customer' },
        { session },
      ),
    );
  });
  await signOutEverywhere(req.valid.params.id);
  res.sendStatus(204);
});
