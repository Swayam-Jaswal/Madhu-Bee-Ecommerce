import { button, escapeHtml, renderLayout } from '../layout.js';

const h1 = (t) =>
  `<h1 style="margin:0 0 16px;font:400 28px/1.15 Fraunces,Georgia,serif;letter-spacing:-0.015em;color:#2B2016">${t}</h1>`;
const p = (t) => `<p style="margin:0 0 12px">${t}</p>`;
const small = (t) => `<p style="margin:0;font-size:13px;color:#6E5F4E">${t}</p>`;

export async function confirmEmail({ name, link }) {
  const first = escapeHtml(name.split(' ')[0]);
  const { html, text } = await renderLayout({
    preheader: 'Confirm your email to finish creating your Madhu-Bee account.',
    bodyHtml: `${h1('Confirm your email')}${p(`Hi ${first},`)}${p('Thanks for signing up. Confirm your email and choose a password to finish creating your account.')}${button(link, 'Choose a password')}${small('This link expires in 24 hours. If you didn’t sign up, you can ignore this email.')}`,
    bodyText: `Hi ${name.split(' ')[0]},\n\nConfirm your email and choose a password to finish creating your Madhu-Bee account:\n${link}\n\nThis link expires in 24 hours. If you didn't sign up, you can ignore this email.`,
  });
  return { subject: 'Confirm your email', html, text };
}

export async function resetPassword({ name, link }) {
  const first = escapeHtml(name.split(' ')[0]);
  const { html, text } = await renderLayout({
    preheader: 'Reset your Madhu-Bee password.',
    bodyHtml: `${h1('Reset your password')}${p(`Hi ${first},`)}${p('We got a request to reset the password for your account. Choose a new one below.')}${button(link, 'Reset password')}${small('This link expires in 1 hour. If you didn’t ask for this, you can ignore this email — your password won’t change.')}`,
    bodyText: `Hi ${name.split(' ')[0]},\n\nReset your Madhu-Bee password here:\n${link}\n\nThis link expires in 1 hour. If you didn't ask for this, you can ignore this email.`,
  });
  return { subject: 'Reset your password', html, text };
}
