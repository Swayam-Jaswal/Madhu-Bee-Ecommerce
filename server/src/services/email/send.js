import { Resend } from 'resend';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { getSettings } from '../settings.js';

// Two transports chosen by EMAIL_TRANSPORT (spec §14): `resend` (production) and `console`
// (development — prints the subject, text and links). Tests read `outbox`.
export const outbox = [];

let resend = null;
function resendClient() {
  resend ??= new Resend(env.RESEND_API_KEY);
  return resend;
}

/**
 * Sends one email. Throws on failure; callers decide whether that matters
 * (sign-up and reset emails → 502 EMAIL_SEND_FAILED; order emails are logged only).
 */
export async function sendEmail({ to, subject, html, text, replyTo, attachments }) {
  let storeEmail = '';
  try {
    storeEmail = (await getSettings()).store.email;
  } catch {
    // settings unavailable: send without reply-to
  }
  const message = {
    from: env.EMAIL_FROM,
    to,
    subject,
    html,
    text,
    replyTo: replyTo ?? (storeEmail || undefined),
    attachments,
  };

  if (env.EMAIL_TRANSPORT === 'resend') {
    const { data, error } = await resendClient().emails.send(message);
    if (error)
      throw Object.assign(new Error(`Resend: ${error.message ?? 'send failed'}`), { cause: error });
    logger.info({ emailId: data?.id, subject }, 'Email sent');
    return { id: data?.id };
  }

  outbox.push({ ...message, sentAt: new Date() });
  if (outbox.length > 50) outbox.shift();
  if (!env.isTest) {
    console.log(
      `\n──── Email (console transport) ────\nTo: ${to}\nSubject: ${subject}\n\n${text}\n────────────────────────────────────\n`,
    );
  }
  return { id: `console-${outbox.length}` };
}
