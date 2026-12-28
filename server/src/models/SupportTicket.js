import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { ticketStatuses } from '../../../shared/support.js';

const { Schema } = mongoose;
const delivery = {
  type: String,
  enum: ['sending', 'sent', 'unconfirmed', 'preview'],
  default: 'sending',
};
const ticket = new Schema(
  {
    reference: {
      type: String,
      unique: true,
      default: () => 'MBH-' + randomBytes(6).toString('hex').toUpperCase(),
    },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: String,
    orderNumber: String,
    message: { type: String, required: true },
    status: { type: String, enum: Object.keys(ticketStatuses), default: 'open' },
    unread: { type: Boolean, default: true },
    acknowledgement: delivery,
    alert: delivery,
    revision: { type: Number, default: 0 },
    replies: [
      {
        text: String,
        author: String,
        by: Schema.Types.ObjectId,
        attemptedAt: Date,
        delivery,
      },
    ],
  },
  { timestamps: true, versionKey: false },
);
ticket.index({ status: 1, updatedAt: -1 });
ticket.index({ unread: 1, updatedAt: -1 });
ticket.index({ updatedAt: -1 });
ticket.index({ orderNumber: 1 });
export const SupportTicket = mongoose.model('SupportTicket', ticket);
