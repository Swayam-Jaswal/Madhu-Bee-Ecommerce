import { readFileSync } from 'node:fs';
import { env } from '../../config/env.js';
import { getSettings } from '../settings.js';

// Shared HTML email layout: inline CSS, 600 px wide, logo, footer with address and links (spec §14).
// Colours follow the designs (Ivory page, Propolis text and buttons, Amber links).

// Mail clients cannot fetch localhost. Bundle the same storefront PNG with every message.
const logo = {
  filename: 'madhu-bee.png',
  contentId: 'madhu-bee-logo@bymadhubee.com',
  contentType: 'image/png',
  content: readFileSync(new URL('../../../../client/public/logo.png', import.meta.url), 'base64'),
};

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function button(href, label) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0"><tr><td style="border-radius:999px;background:#2B2016">
<a href="${escapeHtml(href)}" style="display:inline-block;padding:15px 28px;font:500 15px Inter,Arial,sans-serif;color:#FBF7EF;text-decoration:none;border-radius:999px">${escapeHtml(label)}</a>
</td></tr></table>`;
}

export async function renderLayout({ preheader = '', bodyHtml, bodyText, attachments = [] }) {
  const s = await getSettings();
  const store = s.store;
  const a = store.address ?? {};
  const address = [
    store.legalName || store.name,
    a.line1,
    a.line2,
    a.city,
    [a.state, a.pincode].filter(Boolean).join(' '),
  ]
    .filter(Boolean)
    .join(', ');
  const link = (path) => new URL(path, env.APP_URL).href;

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(store.name)}</title></head>
<body style="margin:0;padding:0;background:#FBF7EF">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FBF7EF"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
<tr><td style="padding:0 0 24px"><a href="${link('/')}"><img src="cid:${logo.contentId}" width="200" alt="${escapeHtml(store.name)}" style="display:block;border:0;width:200px;height:auto"></a></td></tr>
<tr><td style="background:#FFFDF8;border:1px solid #E4D9C6;border-radius:16px;padding:36px 32px;font:400 15px/1.6 Inter,Arial,sans-serif;color:#2B2016">
${bodyHtml}
</td></tr>
<tr><td style="padding:24px 8px 0;font:400 12px/1.6 Inter,Arial,sans-serif;color:#6E5F4E">
${escapeHtml(address)}${store.email ? ` · <a href="mailto:${escapeHtml(store.email)}" style="color:#8A5A0E">${escapeHtml(store.email)}</a>` : ''}<br>
<a href="${link('/shop')}" style="color:#8A5A0E">Shop</a> · <a href="${link('/contact')}" style="color:#8A5A0E">Contact</a> · <a href="${link('/privacy-policy')}" style="color:#8A5A0E">Privacy</a>
</td></tr>
</table></td></tr></table></body></html>`;

  const text = `${bodyText}\n\n—\n${store.name}${address ? `\n${address}` : ''}${store.email ? `\n${store.email}` : ''}\n${link('/')}`;
  return { html, text, attachments: [...attachments, logo] };
}
