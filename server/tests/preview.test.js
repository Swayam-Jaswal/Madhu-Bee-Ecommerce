import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { parseEnv } from '../src/config/env.js';
import { Order } from '../src/models/Commerce.js';
import { getSettings } from '../src/services/settings.js';
import { headForPath } from '../src/services/seo.js';
import { client, createUser, loggedInClient } from './helpers.js';

vi.mock('../src/config/env.js', async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, env: { ...original.env, STOREFRONT_PREVIEW: true } };
});

it('allows a production preview only by explicit opt-in with no payment credentials', () => {
  const config = {
    NODE_ENV: 'production',
    APP_URL: 'https://preview.example.com',
    MONGODB_URI: 'mongodb://localhost/mb_test',
    SESSION_SECRET: randomUUID(),
    GOOGLE_CLIENT_ID: 'test',
    IMAGEKIT_URL_ENDPOINT: 'https://ik.imagekit.io/test',
    IMAGEKIT_PRIVATE_KEY: 'private_test',
    EMAIL_TRANSPORT: 'resend',
    RESEND_API_KEY: 'offline-test-only',
    EMAIL_FROM: 'test@example.com',
    ADMIN_ALERT_EMAIL: 'admin@example.com',
  };
  const preview = { ...config, STOREFRONT_PREVIEW: 'true' };
  expect(parseEnv(preview).env).toMatchObject({ isProd: true, STOREFRONT_PREVIEW: true });
  expect(parseEnv({ ...preview, SESSION_SECRET: '' }).problems).toBeTruthy();
  expect(parseEnv({ ...preview, RAZORPAY_KEY_SECRET: 'test' }).problems).toBeTruthy();
  expect(parseEnv({ ...config, STOREFRONT_PREVIEW: 'typo' }).problems).toBeTruthy();
  for (const value of [undefined, 'false']) {
    const { problems } = parseEnv({ ...config, STOREFRONT_PREVIEW: value });
    expect(problems.filter((p) => p.startsWith('RAZORPAY_'))).toHaveLength(3);
  }
});

it('keeps preview orders closed without changing the admin switch', async () => {
  expect((await getSettings()).storefront.storeOpen).toBe(true);
  const settings = await client().get('/api/settings/public').expect(200);
  expect(settings.body.storeOpen).toBe(false);
  const quote = await client().post('/api/cart/quote').send({ items: [] }).expect(200);
  expect(quote.body).toMatchObject({ storeOpen: false, canCheckout: false });
  const customer = await loggedInClient(await createUser());
  const order = await customer
    .post('/api/orders')
    .send({ items: [], addressId: 'a'.repeat(24), checkoutKey: randomUUID() })
    .expect(409);
  expect(order.body.error).toMatchObject({
    code: 'STORE_CLOSED',
    message: settings.body.closedMessage,
  });
  expect(await Order.countDocuments()).toBe(0);
  expect((await getSettings()).storefront.storeOpen).toBe(true);
  expect((await headForPath('/shop')).noindex).toBe(true);
});
