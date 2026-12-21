import { z } from 'zod';
import { validate } from '../../middleware/validate.js';
import { message } from '../../services/email/commerce.js';
import { text } from '../catalog/schemas.js';
import { AppError } from '../../utils/AppError.js';
const schema = z.object({
  name: text(60, 2),
  email: z.email(),
  phone: text(20)
    .regex(/^(?:(?:\+91[ -]?)?[6-9][0-9 -]{8,15})?$/, 'Enter a valid phone number')
    .optional(),
  orderNumber: text(40).optional(),
  message: text(2000, 1),
  website: text(500).optional(),
});
export const contact = [
  validate({ body: z.union([z.object({ website: z.string().min(1) }), schema]) }),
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
