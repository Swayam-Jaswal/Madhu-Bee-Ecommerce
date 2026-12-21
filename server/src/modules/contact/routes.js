import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { message } from '../../services/email/commerce.js';
import { text } from '../catalog/schemas.js';
import { AppError } from '../../utils/AppError.js';
const schema = z.object({
  name: text(60, 2),
  email: z.email(),
  phone: text(20)
    .transform((v) => v.replace(/[ -]/g, '').replace(/^\+91/, ''))
    .refine((v) => !v || /^[6-9]\d{9}$/.test(v), 'Enter a valid phone number')
    .optional(),
  orderNumber: text(40).optional(),
  message: text(2000, 1),
  website: text(500).optional(),
});
export const contact = [
  (req, res, next) =>
    typeof req.body?.website === 'string' && req.body.website ? res.sendStatus(204) : next(),
  validate({ body: schema }),
  async (req, res) => {
    const b = req.valid.body;
    if (!b.website) {
      try {
        await message({
          replyTo: b.email,
          subject: '[Admin] Contact message',
          text: [b.name, b.email, b.phone, b.orderNumber, b.message].filter(Boolean).join('\n'),
        });
      } catch {
        throw new AppError(502, 'EMAIL_SEND_FAILED', 'We couldn’t send your message.');
      }
    }
    res.sendStatus(204);
  },
];
