import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { button, escapeHtml, renderLayout } from './layout.js';
import { sendEmail } from './send.js';
import { supportAddress } from '../../../../shared/support.js';

// Only fixed server-side addresses and the original enquiry email are allowed.
async function deliver(ticket, kind, text, key) {
  const internal = kind === 'alert';
  const subject = (internal ? '[Admin] New enquiry ' : 'Madhu-Bee support · ') + ticket.reference;
  const url = internal ? env.APP_URL + '/admin/support/' + ticket._id : null;
  try {
    const mail = await renderLayout({
      preheader: subject,
      bodyText: url ? text + '\n\n' + url : text,
      bodyHtml:
        '<div style="white-space:pre-wrap;overflow-wrap:anywhere">' +
        escapeHtml(text) +
        '</div>' +
        (url ? button(url, 'Open enquiry') : ''),
    });
    await sendEmail({
      ...mail,
      to: internal ? env.ADMIN_ALERT_EMAIL : ticket.email,
      from: 'Madhu-Bee Support <' + supportAddress + '>',
      replyTo: internal ? ticket.email : supportAddress,
      subject,
      idempotencyKey: 'support/' + ticket._id + '/' + key,
    });
    return env.EMAIL_TRANSPORT === 'resend' ? 'sent' : 'preview';
  } catch {
    // A network timeout doesn't tell us whether the provider accepted the email.
    logger.warn({ ticket: ticket.reference, kind }, 'Support email was not confirmed');
    return 'unconfirmed';
  }
}

export async function notifySupport(ticket) {
  // Never echo untrusted form text or order information to an unverified address.
  const [acknowledgement, alert] = await Promise.all([
    deliver(
      ticket,
      'acknowledgement',
      'Thanks for contacting Madhu-Bee. We received your message and will get back to you by email.\n\nYour reference is ' +
        ticket.reference +
        '. Please include it if you contact us again.\n\nIf you didn’t send a message, you can ignore this email.',
      'acknowledgement',
    ),
    deliver(
      ticket,
      'alert',
      [ticket.name, ticket.email, ticket.phone, ticket.orderNumber, ticket.message]
        .filter(Boolean)
        .join('\n'),
      'alert',
    ),
  ]);
  return { acknowledgement, alert };
}

export function sendSupportReply(ticket, reply) {
  return deliver(
    ticket,
    'reply',
    reply.text + '\n\nSupport reference ' + ticket.reference,
    reply._id,
  );
}
