import { sendEmail } from './send.js';
import { escapeHtml, renderLayout, button } from './layout.js';
import { env } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
export async function message({ to, subject, text, link, replyTo, attachments }) {
  const bodyHtml =
    '<div style="white-space:pre-line">' +
    escapeHtml(text) +
    '</div>' +
    (link ? button(link, 'View order') : '');
  const mail = await renderLayout({
    bodyHtml,
    bodyText: [text, link].filter(Boolean).join('\n'),
    preheader: subject,
    attachments,
  });
  await sendEmail({ to: to || env.ADMIN_ALERT_EMAIL, subject, ...mail, replyTo });
}
const money = (n) => '₹' + (n / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export async function notifyOrder(o, kind, attachment) {
  try {
    const admin = ['attention', 'new'].includes(kind);
    const a = o.shippingAddress;
    const summary =
      o.items
        .map((l) => [l.name, l.variantLabel, '× ' + l.qty, money(l.lineTotal)].join(' '))
        .join('\n') +
      '\nShipping ' +
      money(o.pricing.shippingFee) +
      ' · Total ' +
      money(o.pricing.total);
    const [subject, text] = {
      paid: [
        'Order confirmed',
        summary +
          '\n' +
          [a.fullName, a.line1, a.line2, a.landmark, a.city, a.state, a.pincode]
            .filter(Boolean)
            .join(', ') +
          '\nWe’ll email you tracking details when your order ships.',
      ],
      new: ['[Admin] New order', summary],
      attention: ['[Admin] Needs attention', o.needsAttention],
      shipped: [
        'Your order has shipped',
        [o.shipment?.courier, o.shipment?.trackingNumber, o.shipment?.trackingUrl]
          .filter(Boolean)
          .join(' · '),
      ],
      cancelled: [
        'Order cancelled & refund initiated',
        money(o.refund?.amount) + ' · Refunds usually reach your account in 5–7 business days.',
      ],
      refunded: [
        'Refund initiated',
        money(o.refund?.amount) + ' · Refunds usually reach your account in 5–7 business days.',
      ],
    }[kind];
    await message({
      to: admin ? env.ADMIN_ALERT_EMAIL : o.customer.email,
      subject: subject + ' — ' + o.orderNumber,
      text: o.orderNumber + '\n' + text,
      link: env.APP_ORIGIN + (admin ? '/admin' : '/account') + '/orders/' + o._id,
      attachments: attachment ? [attachment] : undefined,
    });
  } catch {
    logger.error({ orderNumber: o.orderNumber, kind }, 'Order email failed');
  }
}
