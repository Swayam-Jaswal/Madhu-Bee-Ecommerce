import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { notifySupport } from '../../services/email/support.js';
import { text } from '../catalog/schemas.js';
import { SupportTicket } from '../../models/SupportTicket.js';
const schema = z.object({
  name: text(60, 2),
  email: z.email().max(254).toLowerCase(),
  phone: text(20)
    .transform((v) => v.replace(/[ -]/g, '').replace(/^\+91/, ''))
    .refine((v) => !v || /^[6-9]\d{9}$/.test(v), 'Enter a valid phone number')
    .optional(),
  orderNumber: text(40).toUpperCase().optional(),
  message: text(2000, 1),
  website: text(500).optional(),
});
export const contact = [
  (req, res, next) =>
    typeof req.body?.website === 'string' && req.body.website ? res.sendStatus(204) : next(),
  validate({ body: schema }),
  async (req, res) => {
    const ticket = await SupportTicket.create(req.valid.body);
    const delivery = await notifySupport(ticket);
    // The enquiry is already safe. A notification problem must not prompt a resubmission.
    await SupportTicket.updateOne(
      { _id: ticket._id },
      { $set: delivery },
      { timestamps: false },
    ).catch(() =>
      req.log.warn({ reference: ticket.reference }, 'Could not record support notifications'),
    );
    res.status(201).json({ reference: ticket.reference });
  },
];
