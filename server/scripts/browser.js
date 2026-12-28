// Smoke-test the production bundle on a disposable loopback replica set.
import sharp from 'sharp';
import { checkDashboard } from './dashboard-checks.js';
import { chromium } from 'playwright';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { registerHooks } from 'node:module';
import { randomUUID, createHmac } from 'node:crypto';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import assert from 'node:assert/strict';
// Exercise the real checkout, signed verification, MongoDB transactions, and
// fulfilment API. Replace only the external SDK and provider popup for this test.
const gatewayId = 'order_' + randomUUID();
const paymentId = 'pay_' + randomUUID();
const secret = randomUUID();
const signature = createHmac('sha256', secret)
  .update(gatewayId + '|' + paymentId)
  .digest('hex');
const sdk =
  'export default class FakeGateway { orders = { create: async () => ({id: ' +
  JSON.stringify(gatewayId) +
  '}) }; payments = {refund:async()=>({id:"refund_test",status:"processed"})}; }';
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name === 'razorpay')
      return { url: 'data:text/javascript,' + encodeURIComponent(sdk), shortCircuit: true };
    return next(name, context);
  },
});
const db = await MongoMemoryReplSet.create({
  binary: { version: '8.2.6', downloadDir: join(homedir(), '.cache', 'mongodb-binaries') },
  replSet: { count: 1 },
});
const url = 'http://127.0.0.1:4219';
Object.assign(process.env, {
  MONGODB_URI: db.getUri('browser_test'),
  NODE_ENV: 'test',
  RAZORPAY_KEY_ID: 'test_key',
  RAZORPAY_KEY_SECRET: secret,
  EMAIL_TRANSPORT: 'console',
  APP_URL: url,
});
let browser, http, disconnect;
try {
  await promisify(execFile)(process.execPath, [join(import.meta.dirname, 'seed.js')], {
    env: {
      ...process.env,
      NODE_ENV: 'development',
      LOG_LEVEL: 'silent',
    },
  });
  const { connectDb, disconnectDb } = await import('../src/config/db.js');
  disconnect = disconnectDb;
  await connectDb();
  const { createApp } = await import('../src/app.js');
  const { User } = await import('../src/models/User.js');
  const { hashPassword } = await import('../src/utils/passwords.js');
  const password = randomUUID();
  const email = 'browser@example.test';
  await User.create({
    email,
    name: 'Browser Test',
    passwordHash: await hashPassword(password),
    emailVerified: true,
    role: 'admin',
    addresses: [
      {
        fullName: 'Browser Test',
        phone: '9876543210',
        line1: '12 Example',
        city: 'Mumbai',
        state: 'Maharashtra',
        stateCode: '27',
        pincode: '400050',
        isDefault: true,
      },
    ],
  });
  http = createApp({ serveClient: true }).listen(4219, '127.0.0.1');
  await once(http, 'listening');
  browser = await chromium.launch({ executablePath: process.env.MB_BROWSER });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', (err) => {
    errors.push(err.message);
    console.error(err.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  });
  page.on('response', (r) => {
    if (r.status() >= 400) console.error(r.status(), r.url());
  });
  const shot = async (name) => {
    await page.evaluate(() => globalThis.document.fonts.ready);
    await page.screenshot({ path: join(tmpdir(), 'mb-' + name + '.png'), fullPage: true });
  };
  async function visit(path, title, width = 1440) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(url + path);
    await page.getByRole('heading', { name: title, exact: true }).first().waitFor();
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(
      () => globalThis.document.documentElement.scrollWidth - globalThis.innerWidth,
    );
    if (overflow > 1) errors.push('overflow ' + path + ' ' + width + ': ' + overflow);
    console.log(width, path, await page.title(), overflow);
  }
  const product = '/products/classic-honeycomb-pillar';
  for (const [path, target] of [
    ['/index.html', '/'],
    ['/shop/', '/shop'],
    [product + '/?variant=test', product + '?variant=test'],
  ]) {
    const redirect = await ctx.request.get(url + path, { maxRedirects: 0 });
    assert.equal(redirect.status(), 301);
    assert.equal(redirect.headers().location, target);
  }
  const preview = await ctx.request.get(url + product);
  assert.match(preview.headers()['content-security-policy'], /frame-ancestors 'none'/);
  const html = await preview.text();
  assert.match(html, /<title[^>]*>Classic Honeycomb Pillar/);
  assert.match(html, /property="og:image" content="[^"]+candle-pillar/);
  assert.ok((await (await ctx.request.get(url + '/sitemap.xml')).text()).includes(url + product));
  const schema = JSON.parse(
    html.match(/<script type="application\/ld\+json"[^>]*>(.*)<\/script>/)[1],
  );
  assert.equal(schema['@type'], 'ProductGroup');
  const sensitive = await ctx.request.get(url + '/reset-password?token=example');
  assert.match(sensitive.headers()['cache-control'], /no-store/);
  assert.equal(sensitive.headers()['referrer-policy'], 'no-referrer');
  assert.equal(sensitive.headers()['x-robots-tag'], 'noindex');
  assert.ok(!(await sensitive.text()).includes('token=example'));
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click();
  // Keep account checks independent of the checkout's anonymous cart and cookies.
  await page.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `window.google={accounts:{id:{
        initialize(options){this.callback=options.callback},
        renderButton(el){const button=document.createElement('button'); button.textContent='Test Google sign-in'; button.onclick=()=>this.callback({credential:'test'});el.appendChild(button)}
      }}}`,
    }),
  );
  for (const width of [1440, 390]) {
    await visit('/login', 'Welcome back', width);
    await page.locator('input[type=email]').fill(email);
    await page.locator('input[type=password]').fill(password);
    await click('Log in');
    await page.waitForURL(url + '/shop');
    await visit('/account', 'Your account', width);
    const name = page.locator('input[name=name]');
    const phone = page.locator('input[name=phone]');
    const checkAlignment = async () => {
      const a = await name.boundingBox(),
        b = await phone.boundingBox();
      if (width >= 768) assert.equal(a.y, b.y);
      else {
        assert.equal(a.x, b.x);
        assert.ok(a.y + a.height < b.y);
      }
    };
    await checkAlignment();
    await phone.fill('123');
    await click('Save');
    await page.getByText('Enter a valid 10-digit mobile number').waitFor();
    await checkAlignment();
    const toggles = page.locator('button[aria-controls][aria-pressed]').filter({ hasText: 'Show' });
    assert.equal(await toggles.count(), 4);
    for (const toggle of await toggles.all()) {
      const id = await toggle.getAttribute('aria-controls');
      const input = page.locator('input[id="' + id + '"]');
      await input.fill('temporary sample');
      await toggle.click();
      assert.equal(await input.getAttribute('type'), 'text');
      assert.equal(await page.locator('main input[type=password]').count(), 3);
      await page.locator('button[aria-controls="' + id + '"]').click();
      assert.equal(await input.getAttribute('type'), 'password');
      assert.equal(await input.inputValue(), 'temporary sample');
    }
    await ctx.clearCookies();
  }
  // The production build may have Google disabled when no client ID is supplied.
  await visit('/login', 'Welcome back', 390);
  if (await page.getByText('Test Google sign-in').count()) {
    await page.route('**/api/auth/google', (route) =>
      route.fulfill({ json: { user: { id: 'google-demo', name: 'Test', hasPassword: false } } }),
    );
    await click('Test Google sign-in');
    await page.waitForURL(url + '/shop');
    await page.unroute('**/api/auth/google');
    console.log('Simulated Google callback landed on /shop.');
  }
  await page.goto(url + '/admin');
  await page.waitForURL(/login\?next=%2Fadmin/);
  await page.getByRole('link', { name: 'Create an account' }).click();
  await page.waitForURL(/signup\?next=%2Fadmin/);
  await page.locator('main').getByRole('link', { name: 'Log in', exact: true }).click();
  await page.waitForURL(/login\?next=%2Fadmin/);
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor();
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  const loginResponse = page.waitForResponse((r) => r.url() === url + '/api/auth/login');
  await click('Log in');
  assert.equal((await loginResponse).status(), 200);
  await page.waitForURL(url + '/admin');
  await page.getByRole('heading', { name: 'Overview', exact: true }).waitFor();
  await page.waitForLoadState('networkidle');
  // Long, unbroken coupon text must wrap inside the card without clipping or page overflow.
  const description = 'W'.repeat(120);
  const checkDescription = async () => {
    const text = page.locator('main p').filter({ hasText: description }).first();
    await text.waitFor();
    const fits = await text.evaluate((p) => {
      const doc = p.ownerDocument.documentElement;
      return (
        p.scrollWidth <= p.clientWidth + 1 &&
        p.scrollHeight <= p.clientHeight + 1 &&
        p.offsetHeight > parseFloat(globalThis.getComputedStyle(p).lineHeight) &&
        doc.scrollWidth <= doc.clientWidth + 1
      );
    });
    assert.ok(fits, 'Coupon overflow on ' + page.url() + ' at ' + page.viewportSize().width);
  };
  await visit('/admin/coupons/new', 'Create coupon');
  await page.getByLabel('Code *', { exact: true }).fill('WELCOME10');
  const input = page.getByLabel('Description shown to customers');
  await input.fill(description + 'extra');
  assert.equal(await input.inputValue(), description);
  for (const width of [1440, 1152, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await checkDescription();
  }
  const { Coupon } = await import('../src/models/Commerce.js');
  await Coupon.updateOne({ code: 'WELCOME10' }, { description });
  await page.goto('about:blank');
  await ctx.clearCookies();
  console.log('Account alignment, visibility toggles, shop login and admin return passed.');
  for (const w of [1440, 390]) {
    await visit('/', 'Candlelight from the Himalayan hive', w);
    await shot('home' + w);
    await visit('/shop', 'All candles', w);
    await shot('shop' + w);
    await visit('/shop/pillar-candles?color=Natural&inStock=1', 'Pillar candles', w);
    const canonical = page.locator('head link[rel=canonical]');
    assert.equal(await canonical.getAttribute('href'), url + '/shop/pillar-candles');
    await click('Pillar candles ×');
    await page.waitForURL(/\/shop\?color=Natural&inStock=1$/);
    await click('Clear all');
    await page.waitForURL(url + '/shop');
    await visit(product, 'Classic Honeycomb Pillar', w);
    assert.equal(await canonical.getAttribute('href'), url + product);
    assert.deepEqual(
      JSON.parse(await page.locator('head script[type="application/ld+json"]').textContent()),
      schema,
    );
    assert.equal(
      await page.locator('head meta[property="og:url"]').getAttribute('content'),
      url + product,
    );
    await click('Ivory');
    await click('Medium');
    assert.match(page.url(), /variant=/);
    await shot('product' + w);
    await click('Add to cart');
    await page.getByRole('dialog').getByText('Ivory / Medium', { exact: true }).waitFor();
    await shot('mini' + w);
    await page.getByRole('link', { name: 'View cart' }).click();
    await page.getByPlaceholder('Coupon code').fill('WELCOME10');
    await click('Apply');
    await checkDescription();
    assert.equal(await canonical.count(), 0);
    assert.equal(await page.locator('head script[type="application/ld+json"]').count(), 0);
    assert.equal(await page.locator('head meta[name=robots]').getAttribute('content'), 'noindex');
    await shot('cart' + w);
    if (w === 1440) await page.evaluate(() => globalThis.localStorage.removeItem('mb-cart'));
  }
  await page.getByRole('link', { name: 'Checkout', exact: true }).click();
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await click('Log in');
  await page.waitForURL(url + '/checkout');
  await page.getByRole('button', { name: /Pay ₹/ }).waitFor();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await checkDescription();
  }
  await shot('checkout');
  await page.evaluate(
    ({ paymentId, signature }) => {
      globalThis.Razorpay = class {
        constructor(options) {
          this.options = options;
        }
        on() {}
        open() {
          this.options.handler({
            razorpay_order_id: this.options.order_id,
            razorpay_payment_id: paymentId,
            razorpay_signature: signature,
          });
        }
      };
    },
    { paymentId, signature },
  );
  await page.getByRole('checkbox', { name: 'Add a gift note' }).check();
  await page.locator('textarea[aria-label="Gift note"]').fill('A little light for you.');
  await page.getByRole('button', { name: /Pay ₹/ }).click();
  await page.waitForURL(/\/order\/[a-f0-9]{24}\/success/);
  await page.getByRole('heading', { name: /Thank you/ }).waitFor();
  await page.waitForFunction(
    () => JSON.parse(globalThis.localStorage.getItem('mb-cart')).state.items.length === 0,
  );
  await page.waitForFunction(() => !globalThis.history.state?.usr?.cart);
  const orderId = page.url().split('/').at(-2);
  await page.getByRole('link', { name: 'View order' }).click();
  await page.getByText(/A little light for you/).waitFor();
  const adminOrder = '/admin/orders/' + orderId;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url + adminOrder);
  await checkDescription();
  await click('Mark as shipped');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tracking number *').fill('MB-TEST-0123');
  await dialog.getByRole('button', { name: 'Mark as shipped' }).click();
  await page.getByRole('button', { name: 'Mark as delivered' }).waitFor();
  const summary = await ctx.request.get(url + '/api/orders/' + orderId);
  assert.equal((await summary.json()).shipment.trackingNumber, 'MB-TEST-0123');
  await page.getByRole('link', { name: 'Print packing slip' }).click();
  await page.getByRole('heading', { name: 'Packing slip' }).waitFor();
  assert.ok((await page.pdf({ format: 'A4' })).length > 1000);
  await page.goto(url + adminOrder);
  await click('Mark as delivered');
  await dialog.getByRole('button', { name: 'Mark as delivered' }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Mark as delivered' }).waitFor({ state: 'hidden' });
  await click('Refund');
  await dialog.locator('textarea').fill('Returned item');
  await dialog.getByRole('button', { name: /^Refund ₹/ }).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.goto(url + '/account/orders/' + orderId);
  await page.getByText('Refunded', { exact: true }).first().waitFor();
  assert.equal(
    (await (await ctx.request.get(url + '/api/orders/' + orderId)).json()).refund.status,
    'processed',
  );
  console.log(
    'Simulated gateway checkout → cleared cart → shipping → A4 slip → delivery → refund passed.',
  );

  const managerEmail = 'catalog@example.test';
  await User.create({
    name: 'Catalog Editor',
    email: managerEmail,
    emailVerified: true,
    passwordHash: await hashPassword(password),
  });
  await checkDashboard({ page, url, click, managerEmail, orderId, visit, shot });
  await page.goto('about:blank');
  await page.setExtraHTTPHeaders({});
  await ctx.clearCookies();
  const signedIn = await ctx.request.post(url + '/api/auth/login', {
    headers: { Origin: url },
    data: { email: managerEmail, password },
  });
  assert.equal(signedIn.status(), 200);
  await visit('/account', 'Your account', 390);
  await page.getByRole('link', { name: 'Manage products' }).click();
  await page.waitForURL(url + '/admin/products');
  await page.getByRole('heading', { name: 'Products', exact: true }).waitFor();
  await click('Admin menu');
  const staffNav = page.getByRole('navigation', { name: 'Admin', exact: true });
  await staffNav.getByRole('link', { name: 'Categories' }).waitFor();
  assert.equal(await staffNav.getByRole('link', { name: /^Orders/ }).count(), 0);
  assert.equal(await staffNav.getByRole('link', { name: /^Support/ }).count(), 0);
  await click('Close');
  await page.getByRole('link', { name: '+ Add product' }).click();
  await page.getByRole('heading', { name: 'New product' }).waitFor();
  const buffer = await sharp(
    join(import.meta.dirname, '../../client/public/images/candles/candle-jar-natural-lit.svg'),
  )
    .resize(1200)
    .png()
    .toBuffer();
  await page.locator('input[type=file]').setInputFiles([
    { name: 'jar.png', mimeType: 'image/png', buffer },
    { name: 'detail.png', mimeType: 'image/png', buffer },
  ]);
  await page.getByText(/2 uploaded/).waitFor();
  const alt = page.getByLabel('Alt text *');
  await alt.first().fill('Jar candle');
  await alt.last().fill('Jar detail');
  await page.getByRole('button', { name: 'Move up' }).last().click();
  await page.getByLabel('Name *', { exact: true }).fill('Test Jar');
  await page.getByLabel('Category *').selectOption({ index: 1 });
  await shot('editor');
  assert.equal(await page.getByLabel('SKU', { exact: true }).inputValue(), 'TEST-JAR');
  assert.ok(await page.getByRole('heading', { name: /Price & stock/ }).isVisible());
  await click('+ Add option');
  await page.getByLabel('Option name').fill('Color');
  await page.getByLabel('Option value 1').fill('Gold');
  await click('+ Add value');
  await page.getByLabel('Option value 2').fill('White');
  await click('+ Add option');
  await page.getByLabel('Option name').last().fill('Size');
  await page.getByLabel('Option value 1').last().fill('Small');
  await page.getByRole('button', { name: '+ Add value' }).last().click();
  await page.getByLabel('Option value 2').last().fill('Large');
  await click('Generate variants');
  assert.ok(
    await page
      .locator('.variant-editor')
      .evaluate((el) => el.querySelector('table').scrollWidth <= el.clientWidth + 1),
  );
  for (const [label, value] of Object.entries({
    'Price ₹': '499.50',
    'MRP ₹': '599',
    Stock: '12',
    'Weight g': '100',
  })) {
    await page.getByLabel(label, { exact: true }).first().fill(value);
    await click(label);
  }
  await click('Save draft');
  await page.waitForURL(/products\/[a-f0-9]{24}$/);
  const id = page.url().split('/').at(-1);
  const created = await (await ctx.request.get(url + '/api/admin/products/' + id)).json();
  assert.equal(created.variants.length, 4);
  assert.equal(created.variants[0].price, 49950);
  assert.equal(created.images[0].alt, 'Jar detail');
  assert.equal(created.isActive, false);
  await page.getByLabel('Published').check();
  const publish = page.waitForResponse(
    (r) => r.url().endsWith('/admin/products/' + id) && r.request().method() === 'PUT',
  );
  await click('Save and publish');
  assert.equal((await publish).status(), 200);
  await page.getByText('You have unsaved changes.').waitFor({ state: 'hidden' });
  await visit('/products/test-jar', 'Test Jar', 390);
  await page
    .locator('main img[alt="Jar detail"]')
    .first()
    .evaluate((img) => img.decode());
  console.log(
    'Catalog role → phone photo uploads → reorder → draft → publish → storefront passed.',
  );
  await click('White');
  await click('Large');
  await visit('/shop?color=Gold&maxPrice=500', 'All candles', 390);
  await page.getByRole('heading', { name: 'Test Jar' }).waitFor();

  await visit('/admin/products/new', 'New product', 1440);
  await page.getByLabel('Name *', { exact: true }).fill('Garden Light');
  await page.getByLabel('Candles per pack').fill('2');
  await click('+ Create category');
  await page.getByLabel('New category name').fill('Garden collection');
  await click('Create category');
  await page
    .locator('select option:checked')
    .filter({ hasText: 'Garden collection' })
    .waitFor({ state: 'attached' });
  await page.getByLabel('Description', { exact: true }).fill('Small floral pillar.');
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'garden.png', mimeType: 'image/png', buffer });
  await page.getByText(/1 uploaded/).waitFor();
  await page.getByLabel('Price ₹', { exact: true }).fill('549');
  await page.getByLabel('Weight g', { exact: true }).fill('200');
  await page.getByLabel('Stock', { exact: true }).fill('12');
  await page.getByLabel('Published').check();
  await click('Save and publish');
  await page.waitForURL(/products\/[a-f0-9]{24}$/);
  const garden = await (await ctx.request.get(url + '/api/products/garden-light')).json();
  assert.equal(garden.images[0].alt, 'Garden Light');
  assert.equal(garden.variants[0].mrp, 54900);
  assert.equal(garden.packSize, 2);
  assert.ok(garden.inStock);
  console.log('Single candle, inline category, automatic MRP and photo description passed.');
  await visit('/faq', 'Questions, answered', 360);
  await visit('/shipping-policy', 'Shipping policy', 390);
  await visit('/contact', 'We’d love to hear from you', 390);
  for (const w of [320, 360, 768, 1024, 1280]) {
    await visit('/', 'Candlelight from the Himalayan hive', w);
    await visit('/shop', 'All candles', w);
    await visit(product, 'Classic Honeycomb Pillar', w);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  http?.close();
  await disconnect?.();
  hooks.deregister();
  await db.stop();
}
