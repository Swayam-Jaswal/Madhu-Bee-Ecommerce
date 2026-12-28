import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { SupportTicket } from '../../models/SupportTicket.js';
import { Order } from '../../models/Commerce.js';
import { env } from '../../config/env.js';
import { sendSupportReply } from '../../services/email/support.js';
import { AppError } from '../../utils/AppError.js';
import { page, params, text } from '../catalog/schemas.js';
import { found, list, matchText } from '../catalog/routes.js';
import { ticketStatuses, maxReplyLength } from '../../../../shared/support.js';

export const support = Router();
const states = Object.keys(ticketStatuses);
const query = z.object({
  page,
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['all', 'unread', ...states]).default('all'),
  q: text(120).optional(),
  orderNumber: text(40).toUpperCase().optional(),
});
const revision = z.int().nonnegative();
const change = z.union([
  z.strictObject({ unread: z.boolean() }),
  z.strictObject({ status: z.enum(states), revision }),
]);
const reply = z.strictObject({
  text: text(maxReplyLength, 1),
  revision,
  resolve: z.boolean().default(false),
});
const stale = () =>
  new AppError(
    409,
    'STALE',
    'This enquiry changed. Refresh and check its replies before sending again.',
  );

support.get('/counts', async (_req, res) => {
  const groups = await SupportTicket.aggregate([
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        unread: { $sum: { $cond: ['$unread', 1, 0] } },
      },
    },
  ]);
  const counts = { all: 0, unread: 0, open: 0, in_progress: 0, resolved: 0 };
  for (const group of groups) {
    counts[group._id] = group.count;
    counts.all += group.count;
    counts.unread += group.unread;
  }
  res.json(counts);
});

support.get('/', validate({ query }), async (req, res) => {
  const q = req.valid.query;
  const filter = {};
  if (q.status === 'unread') filter.unread = true;
  else if (q.status !== 'all') filter.status = q.status;
  if (q.orderNumber) filter.orderNumber = q.orderNumber;
  if (q.q)
    filter.$or = ['reference', 'email', 'name', 'orderNumber'].map((field) => ({
      [field]: matchText(q.q),
    }));
  const result = await list(
    SupportTicket,
    filter,
    q,
    { updatedAt: -1 },
    'reference status unread name email orderNumber message createdAt updatedAt',
  );
  for (const item of result.items) item.message = item.message.slice(0, 160);
  res.json(result);
});

const busy = (ticket) => {
  const last = ticket.replies.at(-1);
  return last?.delivery === 'sending' && Date.now() - last.attemptedAt.getTime() < 120000;
};
async function detail(ticket) {
  // An order number alone is not enough. Never return this match to a public caller.
  const order =
    ticket.orderNumber &&
    (await Order.findOne(
      {
        orderNumber: ticket.orderNumber,
        'customer.email': ticket.email,
      },
      '_id',
    ).lean());
  const {
    reference,
    name,
    email,
    phone,
    orderNumber,
    message,
    revision,
    status,
    unread,
    createdAt,
    acknowledgement,
    alert,
  } = ticket;
  return {
    id: String(ticket._id),
    reference,
    name,
    email,
    phone,
    orderNumber,
    message,
    revision,
    status,
    unread,
    createdAt,
    acknowledgement,
    alert,
    orderId: order ? String(order._id) : null,
    preview: env.EMAIL_TRANSPORT !== 'resend',
    sending: busy(ticket),
    replies: ticket.replies.map(({ _id, text, author, attemptedAt, delivery }) => ({
      id: String(_id),
      text,
      author,
      attemptedAt,
      delivery:
        delivery === 'sending' && Date.now() - attemptedAt.getTime() >= 120000
          ? 'unconfirmed'
          : delivery,
    })),
  };
}
support.get('/:id', validate({ params }), async (req, res) => {
  res.json(await detail(found(await SupportTicket.findById(req.valid.params.id).lean())));
});
support.patch('/:id', validate({ params, body: change }), async (req, res) => {
  const { id } = req.valid.params;
  const input = req.valid.body;
  if ('unread' in input) {
    const result = await SupportTicket.updateOne(
      { _id: id },
      { $set: { unread: input.unread } },
      { timestamps: false },
    );
    found(result.matchedCount);
    return res.sendStatus(204);
  }
  const before = found(await SupportTicket.findById(id).lean());
  if (busy(before)) throw stale();
  const updated = await SupportTicket.findOneAndUpdate(
    { _id: id, revision: input.revision },
    { $set: { status: input.status, unread: false }, $inc: { revision: 1 } },
    { returnDocument: 'after' },
  ).lean();
  if (!updated) throw stale();
  res.json(await detail(updated));
});

support.post('/:id/replies', validate({ params, body: reply }), async (req, res) => {
  const { id } = req.valid.params;
  const input = req.valid.body;
  const ticket = found(await SupportTicket.findById(id).lean());
  if (busy(ticket) || ticket.revision !== input.revision) throw stale();
  const last = ticket.replies.at(-1);
  // Claim the revision before sending. Retrying the same uncertain message reuses
  // its provider idempotency key, including after a server restart.
  const retry =
    last && ['unconfirmed', 'sending'].includes(last.delivery) && last.text === input.text;
  const attempt = {
    _id: retry ? last._id : new mongoose.Types.ObjectId(),
    by: req.user._id,
    author: req.user.name,
    text: input.text,
    delivery: 'sending',
    attemptedAt: new Date(),
  };
  const index = ticket.replies.length - (retry ? 1 : 0);
  const claim = await SupportTicket.updateOne(
    { _id: id, revision: input.revision },
    {
      $inc: { revision: 1 },
      ...(retry ? { $set: { ['replies.' + index]: attempt } } : { $push: { replies: attempt } }),
    },
  );
  if (!claim.modifiedCount) throw stale();
  const delivery = await sendSupportReply(ticket, attempt);
  const confirmed = delivery !== 'unconfirmed';
  const updated = await SupportTicket.findOneAndUpdate(
    { _id: id, revision: input.revision + 1 },
    {
      $set: {
        ['replies.' + index + '.delivery']: delivery,
        ...(confirmed ? { status: input.resolve ? 'resolved' : 'in_progress', unread: false } : {}),
      },
      $inc: { revision: 1 },
    },
    { returnDocument: 'after' },
  ).lean();
  if (!updated) throw stale();
  if (!confirmed)
    throw new AppError(
      502,
      'EMAIL_UNCONFIRMED',
      'Email not confirmed. Check Resend before retrying to avoid sending twice.',
    );
  res.status(201).json(await detail(updated));
});
