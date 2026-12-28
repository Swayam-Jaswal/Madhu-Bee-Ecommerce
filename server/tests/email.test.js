import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { message } from '../src/services/email/commerce.js';
import { sendEmail } from '../src/services/email/send.js';
import { confirmEmail, resetPassword } from '../src/services/email/templates/auth.js';

vi.mock('../src/config/env.js', async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    env: { ...original.env, EMAIL_TRANSPORT: 'resend', RESEND_API_KEY: 'offline-test-only' },
  };
});

// Exercise the installed Resend SDK's serialization, but intercept all HTTP requests.
let payload;
beforeEach(() => {
  payload = undefined;
  vi.stubGlobal('fetch', async (_url, options) => {
    payload = JSON.parse(options.body);
    return Response.json({ id: 'offline' });
  });
});
afterEach(() => vi.unstubAllGlobals());

function expectInlineLogo() {
  const cid = payload.html.match(/<img src="cid:([^"]+)"/)?.[1];
  expect(cid).toBeTruthy();
  expect(payload.html).not.toMatch(/<img src="https?:/);
  const images = payload.attachments.filter((a) => a.content_id === cid);
  expect(images).toHaveLength(1);
  expect(images[0].content_type).toBe('image/png');
  const png = readFileSync(new URL('../../client/public/logo.png', import.meta.url));
  expect(Buffer.from(images[0].content, 'base64').equals(png)).toBe(true);
}

for (const origin of ['http://localhost:5173', 'https://bymadhubee.com']) {
  it.each([
    ['complete-signup', confirmEmail],
    ['reset-password', resetPassword],
  ])(`embeds the storefront logo for %s on ${origin}`, async (path, template) => {
    env.APP_URL = origin;
    const link = `${origin}/${path}?token=sample`;
    const mail = await template({ name: 'Test User', link });
    await sendEmail({ to: 'test@example.com', ...mail });
    expectInlineLogo();
    expect(payload.attachments).toHaveLength(1);
    expect(payload.html).toContain(`href="${link}"`);
    expect(payload.text).toContain(link);
  });
}

it('keeps the invoice PDF alongside the inline logo', async () => {
  const invoice = { filename: 'invoice.pdf', content: Buffer.from('%PDF-test') };
  await message({
    to: 'test@example.com',
    subject: 'Order shipped',
    text: 'Shipment details',
    attachments: [invoice],
  });
  expectInlineLogo();
  expect(payload.attachments).toHaveLength(2);
  expect(payload.attachments).toContainEqual({
    filename: invoice.filename,
    content: invoice.content.toString('base64'),
  });
});
