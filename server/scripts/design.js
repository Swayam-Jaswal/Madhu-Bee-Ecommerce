// Render the actual built application with repeatable synthetic data. No Atlas or provider access.
import { chromium } from 'playwright';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import { tmpdir, homedir } from 'node:os';
import { join, basename } from 'node:path';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
const root = join(import.meta.dirname, '../..');
const refs = JSON.parse(readFileSync(join(root, 'design/pages.json'), 'utf8'));
const out = process.env.MB_DIR || join(tmpdir(), 'mb-visual');
mkdirSync(out, { recursive: true });
const filter = new RegExp(process.argv[2] || '.*');
const jobs = refs.slice(9).flatMap((d) =>
  [d, ...d.states].map((x) => ({
    ...d,
    props: x.props || {},
    name: basename(x.screenshot, '.png'),
    ref: x.screenshot,
  })),
);
jobs.push(
  ...jobs
    .filter((d) => d.id.startsWith('A-'))
    .map((d) => ({ ...d, name: 'phone-' + d.name, designWidth: 390, ref: null })),
);
const db = await MongoMemoryReplSet.create({
  binary: { version: '8.2.6', downloadDir: join(homedir(), '.cache', 'mongodb-binaries') },
  replSet: { count: 1 },
});
const url = 'http://127.0.0.1:4225';
Object.assign(process.env, {
  MONGODB_URI: db.getUri('visual_test'),
  NODE_ENV: 'test',
  EMAIL_TRANSPORT: 'console',
  APP_URL: url,
  LOG_LEVEL: 'silent',
});
const issues = [],
  rows = [];
let browser, http, disconnect;
try {
  await promisify(execFile)(process.execPath, [join(import.meta.dirname, 'seed.js')], {
    env: { ...process.env, NODE_ENV: 'development' },
  });
  const { connectDb, disconnectDb } = await import('../src/config/db.js');
  disconnect = disconnectDb;
  await connectDb();
  const { createApp } = await import('../src/app.js');
  const { User } = await import('../src/models/User.js');
  const { Product, Coupon } = await import('../src/models/Commerce.js');
  const { hashPassword } = await import('../src/utils/passwords.js');
  const password = randomUUID(),
    email = 'ananya@example.test',
    name = 'Ananya Sharma',
    phone = '9876543210';
  const addresses = Array.from({ length: 5 }, (_, i) => ({
    fullName: name,
    phone,
    line1: i ? 'B-204, Green Heights' : '42, Rajpur Road',
    line2: i ? 'Andheri West' : 'Jakhan',
    city: i ? 'Mumbai' : 'Dehradun',
    state: i ? 'Maharashtra' : 'Uttarakhand',
    stateCode: i ? '27' : '05',
    pincode: i ? '400053' : '248001',
    isDefault: i === 0,
  }));
  await User.create({
    email,
    name,
    passwordHash: await hashPassword(password),
    emailVerified: true,
    role: 'admin',
    addresses: addresses.slice(0, 2),
    phone,
  });
  await User.create({
    email: 'admin@example.test',
    name: 'Aditi Kapoor',
    role: 'admin',
    emailVerified: true,
  });
  const customer = await User.create({
    name,
    email: 'shopper@example.test',
    emailVerified: true,
    phone,
    addresses: addresses.slice(0, 2),
  });
  const products = await Product.find().sort({ sortOrder: 1 });
  const coupon = await Coupon.findOne({ code: 'WELCOME10' });
  const cart = products
    .slice(0, 2)
    .map((p, i) => ({ productId: p.id, variantId: p.variants[0].id, qty: i ? 1 : 2 }));
  const items = cart.map((l, i) => {
    const p = products[i],
      v = p.variants[0];
    return {
      ...l,
      name: p.name,
      sku: v.sku,
      image: p.images[0].url,
      variantLabel: v.optionValues.join(' / '),
      unitPrice: v.price,
      unitMrp: v.mrp,
      lineSubtotal: l.qty * v.price,
      lineDiscount: (l.qty * v.price) / 10,
      lineTotal: l.qty * v.price * 0.9,
    };
  });
  const subtotal = items.reduce((t, l) => t + l.lineSubtotal, 0);
  const at = '2026-06-07T10:06:00Z';
  function order(status = 'shipped', i = 0) {
    const shipped = ['shipped', 'delivered', 'refunded'].includes(status);
    const timeline = [
      'pending_payment',
      ...(status === 'pending_payment' ? [] : ['paid']),
      ...(shipped ? ['shipped'] : []),
      ...(['delivered', 'cancelled', 'refunded'].includes(status) ? [status] : []),
    ].map((status) => ({ status, at }));
    return {
      id: 'abc' + i,
      user: customer.id,
      customer: { name, email, phone },
      status,
      orderNumber: 'MB-100' + (8 - i),
      createdAt: at,
      items,
      pricing: { total: subtotal * 0.9, discount: subtotal / 10, shippingFee: 0, subtotal },
      payment:
        status === 'pending_payment'
          ? {}
          : {
              amountPaid: subtotal * 0.9,
              paidAt: at,
              method: 'upi',
              razorpayPaymentId: 'pay_sample',
              razorpayOrderId: 'order_sample',
            },
      stockDeducted: true,
      shippingAddress: addresses[0],
      coupon: { code: 'WELCOME10', description: '10% off your first order' },
      giftNote: 'Happy birthday! With love, Ananya.',
      timeline,
      statusHistory: timeline,
      ...(shipped && {
        shipment: { courier: 'Blue Dart', trackingNumber: '7894561230', trackingUrl: '#track' },
        hasInvoice: true,
        invoice: { number: 'MB/26-27/00001', date: at },
      }),
      ...(['refunded', 'cancelled'].includes(status) && {
        refund: { amount: subtotal * 0.9, status: 'processed', createdAt: at, processedAt: at },
        hasCreditNote: shipped,
      }),
    };
  }
  http = createApp({ serveClient: true }).listen(4225, '127.0.0.1');
  await once(http, 'listening');
  browser = await chromium.launch({ executablePath: process.env.MB_BROWSER });
  const ctx = await browser.newContext();
  const login = await ctx.request.post(url + '/api/auth/login', {
    headers: { Origin: url },
    data: { email, password },
  });
  if (!login.ok()) throw Error('Fixture sign in failed');
  const { user } = await login.json();
  const product = '/products/' + products[0].slug;
  const results = ['shipped', 'delivered', 'refunded', 'cancelled'].map(order);
  const list = (items) => ({ items, total: items.length, page: 1, limit: 20, totalPages: 1 });
  // Isolate browser storage so concurrently rendered carts cannot overwrite each other.
  const storageState = await ctx.storageState();
  async function capture(d) {
    const { name: key, props: p, designWidth: width } = d;
    const id = d.id.replace(/^M-/, '');
    const isAdmin = id.startsWith('A-');
    const account = [
      'Orders',
      'OrderDetails',
      'Checkout',
      'OrderSuccess',
      'Account',
      'Addresses',
    ].includes(id);
    const action = p.message || p.state,
      empty = p.empty || action === 'empty';
    const top = {
      Shop:
        {
          category: '/shop/pillar-candles?color=Natural&inStock=1',
          search: '/search?q=pillar',
          'no-match': '/shop?minPrice=20000',
          'no-results': '/search?q=lavender',
        }[p.mode] || '/shop?color=Natural&minPrice=500&maxPrice=1000&inStock=1',
      Product: product,
      MiniCart: product,
      OrderSuccess: '/order/abc0/success',
      OrderDetails: '/account/orders/abc0',
      Login: '/login' + (p.fromCheckout === false ? '' : '?next=/checkout'),
      Policy:
        {
          'Refund & cancellation policy': '/refund-policy',
          'Terms of service': '/terms',
          'Privacy policy': '/privacy-policy',
        }[p.policy] || '/shipping-policy',
      NotFound: action ? product : '/not-a-page',
      'A-ProductEditor': '/admin/products/' + products[0].id,
      'A-CouponEditor': '/admin/coupons/' + coupon.id,
      'A-CustomerDetails': '/admin/customers/' + customer.id,
    };
    const route = top[id] || d.route.replace(':id', 'abc0').replace('…', 'a'.repeat(64));
    const page = await browser.newPage({
      storageState,
      deviceScaleFactor: d.screenshotScale,
      // Each fixture represents a separate loopback shopper behind the app proxy.
      extraHTTPHeaders: { 'X-Forwarded-For': '127.0.0.' + (2 + jobs.indexOf(d)) },
    });
    page.setDefaultTimeout(8500);
    await page.setViewportSize({
      width,
      height: width === 390 ? 844 : width === 794 ? 1123 : isAdmin ? 960 : 900,
    });
    const flags = [];
    page.on('response', (res) => {
      if (res.status() === 429) flags.push('Rate limit on ' + new URL(res.url()).pathname);
    });
    page.on('pageerror', (e) => flags.push(e.message));
    page.on('dialog', async (dlg) => {
      flags.push('Native dialog: ' + dlg.message());
      await dlg.dismiss();
    });
    await page.addInitScript(
      ({ items, couponCode, action }) => {
        globalThis.localStorage.setItem(
          'mb-cart',
          JSON.stringify({ state: { items, couponCode }, version: 0 }),
        );
        if (action === 'taking longer') {
          const timer = globalThis.setTimeout;
          globalThis.setTimeout = (fn, ms, ...args) => timer(fn, ms === 60000 ? 20 : ms, ...args);
        }
        globalThis.Razorpay = class {
          constructor(o) {
            this.o = o;
          }
          on(event, fn) {
            this.fail = fn;
          }
          open() {
            if (action === 'payment failed')
              this.fail({ error: { description: 'Payment failed. Try again.' } });
            if (action !== 'opening payment') this.o.modal.ondismiss();
          }
        };
      },
      {
        items: empty ? [] : cart,
        couponCode: p.coupon === 'none' ? null : p.coupon === 'error' ? 'INVALID' : 'WELCOME10',
        action,
      },
    );
    const status =
      { Confirmed: 'paid', 'To ship': 'paid', Unpaid: 'pending_payment' }[p.status] ||
      p.status?.toLowerCase() ||
      (id === 'OrderSuccess'
        ? action
          ? 'pending_payment'
          : 'paid'
        : p.flag || ['mark as shipped', 'cancel & refund'].includes(p.dialog)
          ? 'paid'
          : 'shipped');
    const o = order(status);
    if (p.flag) o.needsAttention = p.flag.toLowerCase().replaceAll(' ', '_');
    await page.route('**/api/**', async (r) => {
      const path = new URL(r.request().url()).pathname.slice(4);
      const json = (json, status = 200) => r.fulfill({ status, json });
      const error = (code, message = 'Please try again.') =>
        json({ error: { code, message } }, 400);
      const read = async () => (await r.fetch()).json();
      // The handoff shows example cards even when their prices or stock fall
      // outside the selected filters. Model that particular UI state here only.
      // browser.js checks the live local catalog filters and stock.
      if (
        id === 'Shop' &&
        path === '/products' &&
        (!p.mode || ['category', 'filters open'].includes(p.mode))
      ) {
        const catalog = await (await r.fetch({ url: url + '/api/products' })).json();
        const [pillar, jar, tapers, gift, tealights] = catalog.items;
        if (p.mode === 'category') {
          const items = ['natural-lit', 'ivory-lit', 'natural-unlit', 'ivory-unlit']
            .slice(0, width === 390 ? 4 : 3)
            .map((art, i) => ({
              ...pillar,
              id: pillar.id + i,
              image: { ...pillar.image, url: '/images/candles/candle-pillar-' + art + '.svg' },
            }));
          return json({ ...catalog, items, total: 6, totalPages: 2 });
        }
        return json({
          ...catalog,
          items: [
            pillar,
            tealights,
            tapers,
            jar,
            gift,
            {
              ...jar,
              id: jar.id + '2',
              inStock: false,
              image: { ...jar.image, url: '/images/candles/candle-jar-ivory-lit.svg' },
            },
          ],
          total: 57,
          totalPages: 3,
        });
      }
      if (path === '/settings/public') {
        const s = await read();
        return json({
          ...s,
          social: {
            whatsapp: '9000000000',
            instagram: 'https://example.test/instagram',
            facebook: 'https://example.test/facebook',
          },
        });
      }
      if (path === '/auth/me')
        return json({
          user:
            account || isAdmin
              ? { ...user, role: isAdmin ? 'admin' : 'customer', hasPassword: !p.signIn }
              : null,
        });
      if (path === '/me/addresses')
        return json({
          addresses: addresses
            .slice(0, empty ? 0 : action === '5 saved' ? 5 : 2)
            .map((a, i) => ({ ...a, id: String(i) })),
        });
      if (path === '/auth/token-info') return action ? error('TOKEN_INVALID') : json({ email });
      if (path.startsWith('/auth/')) {
        const code = {
          'wrong email or password': 'INVALID_CREDENTIALS',
          'unfinished sign-up': 'SIGNUP_INCOMPLETE',
          'uses Google': 'USE_GOOGLE',
          blocked: 'ACCOUNT_BLOCKED',
          'too many attempts': 'RATE_LIMITED',
          'account exists': 'EMAIL_TAKEN',
          'email failed': 'EMAIL_SEND_FAILED',
        }[action];
        return code ? error(code) : json({ ok: true });
      }
      if (path === '/contact')
        return action === 'failed' ? error('EMAIL_SEND_FAILED') : json({ ok: true });
      if (path === '/cart/quote' && action === 'store paused')
        return json({ ...(await read()), storeOpen: false, canCheckout: false });
      if (path === '/orders' && id === 'Checkout')
        return action === 'cart changed'
          ? error('CART_CHANGED')
          : action === 'could not start'
            ? error('PAYMENT_PROVIDER_ERROR', 'We couldn’t start the payment. Please try again.')
            : json({ orderId: o.id, razorpay: { amount: subtotal } });
      if (path === '/admin/stats') {
        const data = await read();
        if (!data.days) return json(data, 400);
        const days = data.days.map((x, i) => ({
          ...x,
          orders: 1 + (i % 6),
          revenue: (((i * 13) % 17) + 1) * 85000,
        }));
        return json({
          ...data,
          days,
          orders: 85,
          average: 146450,
          revenue: 12450000,
          newCustomers: 41,
          refunds: { count: 2, amount: 249900 },
          products: products.map((v, i) => ({ _id: v.id, name: v.name, units: 20 - i })),
          coupons: [{ _id: 'WELCOME10', uses: 21, discount: 150000 }],
          recent: results,
          toShip: results.map((_, i) => order('paid', i)),
          attention: ['stock_conflict', 'duplicate_payment', 'amount_mismatch'].map(
            (needsAttention, i) => ({ ...order('paid', i), needsAttention }),
          ),
        });
      }
      if (path === '/orders') return json(list(empty ? [] : results));
      if (path === '/orders/abc0' || path === '/admin/orders/abc0') return json(o);
      if (path.startsWith('/admin/orders/abc0/'))
        return error('REFUND_FAILED', 'The refund could not be started. Please try again.');
      if (path === '/admin/orders')
        return json({
          ...list(empty ? [] : Array.from({ length: 5 }, (_, i) => order('paid', i))),
          counts: { paid: 5, shipped: 3, all: 8 },
        });
      if (path === '/admin/customers/' + customer.id)
        return json({
          ...(await read()),
          isBlocked: !!p.status,
          orders: results.length,
          spent: subtotal * 3,
          history: list(results),
        });
      if (empty && path.startsWith('/admin/')) return json(list([]));
      if (path === product && id === 'NotFound')
        return json({ error: { message: 'Something went wrong' } }, 500);
      if (path === product && action) {
        const x = await read();
        for (const v of x.variants)
          Object.assign(
            v,
            action === 'sold out'
              ? { inStock: false, maxQty: 0, stockLeft: null }
              : { stockLeft: 2, maxQty: 2 },
          );
        return json(x);
      }
      return r.continue();
    });
    try {
      const click = (name) =>
        page
          .getByRole('button', { name, exact: typeof name === 'string' })
          .first()
          .click();
      await page.goto(url + route);
      await page.locator('h1,main [role=alert],main h2').first().waitFor({ state: 'attached' });
      await page.waitForLoadState('networkidle');
      if (id === 'Addresses' && !action) {
        const form = page.locator('main form').last();
        await form.locator('[name=fullName]').fill(name);
        await form.locator('[name=phone]').fill('98765 4321');
        await form.locator('[name=city]').fill('Mumbai');
        await form.locator('[name=pincode]').fill('400050');
        await form.locator('[name=state]').selectOption('Maharashtra');
        await page.getByText('Enter a valid 10-digit mobile number').waitFor();
      }
      if (p.mode === 'filters open') {
        await click(/^Filters/);
        await page
          .getByRole('dialog')
          .getByRole('button', { name: /Show .* candles/ })
          .waitFor();
        await page.setViewportSize({ width, height: d.designHeight });
      }
      if (p.colour) await click(p.colour);
      if (id === 'Product' && !action) await click('Medium');
      if (id === 'Checkout') {
        await page.getByRole('checkbox', { name: 'Add a gift note' }).check();
        await page
          .locator('textarea[aria-label="Gift note"]')
          .fill('Happy birthday, Maa! Love, Ananya');
      }
      if (id === 'MiniCart') await page.getByRole('link', { name: /^Cart,/ }).click();
      if (action && ['Login', 'Signup', 'ForgotPassword', 'Contact'].includes(id)) {
        await page.locator('main input[type=email]').first().fill(email);
        if (['Signup', 'Contact'].includes(id)) await page.locator('input[name=name]').fill(name);
        if (id === 'Login') await page.locator('input[type=password]').fill('test-password');
        if (id === 'Contact') await page.locator('textarea').fill('When will my order arrive?');
        await page
          .locator('main form')
          .last()
          .evaluate((el) => el.requestSubmit());
      }
      if (id === 'Checkout' && action && action !== 'store paused') await click(/^Pay ₹/);
      if (p.dialog) {
        await click(
          p.dialog === 'mark as shipped'
            ? 'Mark as shipped'
            : p.dialog === 'cancel & refund'
              ? 'Cancel & refund'
              : 'Refund',
        );
        if (p.dialog === 'mark as shipped') {
          await page.getByLabel('Tracking number *').fill('DL1234567890');
        } else {
          await page
            .locator('dialog[open] textarea')
            .fill('Customer asked to cancel before dispatch.');
        }
        if (p.dialog === 'refund error') {
          await page.locator('dialog[open] form').evaluate((el) => el.requestSubmit());
        }
      }
      if (p.confirmBlock) await click(/^Block/);
      if (p.confirmRemove) await click(/^Remove/);
      if (p.showMenu) await page.locator('summary').first().click();
      if (id === 'A-ProductEditor' && p.unsaved !== false)
        await page.getByLabel('Name *', { exact: true }).fill(products[0].name + ' ');

      await page.waitForTimeout(220);
      if (p.dialog && width > 1000) {
        await page.setViewportSize({
          width,
          height: await page.evaluate(() => globalThis.document.documentElement.scrollHeight),
        });
      }
      await page.evaluate(async () => {
        globalThis.scrollTo(0, 0);
        for (const i of globalThis.document.images) i.loading = 'eager';
        await globalThis.document.fonts.ready;
        await Promise.all(
          Array.from(globalThis.document.images, (x) => x.decode().catch(() => {})),
        );
      });
      const stats = await page.evaluate(() => {
        const dom = globalThis.document;
        return {
          height: dom.documentElement.scrollHeight,
          overflow: dom.documentElement.scrollWidth - globalThis.innerWidth,
          title: dom.title,
          broken: Array.from(dom.images).filter((i) => !i.naturalWidth).length,
          text: dom.body.innerText,
        };
      });
      const expectedText = {
        'sold out': 'Sold out',
        'low stock': 'Only 2 left',
        'opening payment': 'Opening secure payment',
        'payment cancelled': 'Payment cancelled',
        'payment failed': 'Payment failed',
        'cart changed': 'Some items changed',
        'could not start': 'couldn’t start',
        'check your email': 'Check your email',
        'wrong email or password': 'Wrong email or password',
        blocked: 'has been blocked',
        'too many attempts': 'Too many attempts',
        'uses Google': 'uses Google',
        'account exists': 'account with this email',
        sent: 'Thanks',
        failed: 'couldn’t send',
        error: 'Something went wrong',
      }[action];
      if (expectedText && !stats.text.includes(expectedText))
        flags.push('State not visible: ' + expectedText);
      if (
        stats.overflow > 1 ||
        stats.broken ||
        !stats.text.trim() ||
        stats.text.includes('Loading…') ||
        /\b(NaN|undefined)\b/.test(stats.text)
      )
        flags.push('overflow ' + stats.overflow + ', broken images ' + stats.broken);
      if (
        p.dialog ||
        p.confirmBlock ||
        p.confirmRemove ||
        p.mode === 'filters open' ||
        id === 'MiniCart'
      )
        if (!(await page.locator('dialog[open]').count())) flags.push('Dialog missing');
      await page.screenshot({
        path: join(out, key + '.png'),
        fullPage: !['MiniCart'].includes(id) && p.mode !== 'filters open',
        animations: 'disabled',
      });
      if (['Home', 'M-Home', 'A-Admins'].includes(key)) {
        const parts =
          key === 'A-Admins'
            ? { AdminNav: 'aside' }
            : width === 390
              ? { HeaderM: 'header', FooterM: 'footer' }
              : {
                  Header: 'header',
                  Footer: 'footer',
                  Logo: 'header [aria-label="MadhuBee home"]:visible',
                  Candle: 'main img[src$="pillar-natural-lit.svg"]',
                  ProductCard: 'main article',
                };
        for (const [part, selector] of Object.entries(parts))
          await page
            .locator(selector)
            .first()
            .screenshot({ path: join(out, part + '.png') });
      }
      const widths = [];
      if (d.id === key && id !== 'MiniCart' && width !== 794) {
        for (const size of width === 390 ? [360] : [768, 1024, 1280]) {
          await page.setViewportSize({ width: size, height: 900 });
          const overflow = await page.evaluate(
            () => globalThis.document.documentElement.scrollWidth - globalThis.innerWidth,
          );
          widths.push(size);
          if (overflow > 1) flags.push('Horizontal overflow ' + overflow + 'px at ' + size);
        }
      }
      if (key.startsWith('phone-')) {
        const hiddenColumns = () =>
          page
            .locator('main table')
            .evaluateAll((tables) =>
              tables.some((table) => table.scrollWidth > table.parentElement.clientWidth + 1),
            );
        if (await hiddenColumns()) flags.push('Hidden columns at 390');
        await page.setViewportSize({ width: 360, height: 844 });
        widths.push(360);
        if (await hiddenColumns()) flags.push('Hidden columns at 360');
        if (await page.evaluate(() => globalThis.document.documentElement.scrollWidth > 361))
          flags.push('Horizontal overflow at 360');
      }
      writeFileSync(join(out, key + '.txt'), stats.text);
      rows.push({
        key,
        ref: d.ref,
        width,
        widths,
        height: stats.height,
        expected: d.designHeight,
        flags,
      });
      console.log(key, stats.height, flags.join(','));
    } catch (e) {
      flags.push(e.message.split('\n')[0]);
    } finally {
      if (flags.length) {
        issues.push([key, flags]);
        console.error('ISSUE', key, ...flags);
      }
      await page.close();
    }
  }
  const queue = jobs.filter((d) => filter.test(d.name));
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (queue.length) await capture(queue.shift());
    }),
  );
  writeFileSync(join(out, 'report.json'), JSON.stringify({ rows, issues }, null, 2));
  if (!process.argv[2]) {
    const { compare } = await import('./compare.js');
    await compare(browser, root, out, refs, rows);
  }
  console.log('Rendered', rows.length, 'issues', issues.length);
  if (issues.length) process.exitCode = 1;
} finally {
  await browser?.close();
  http?.close();
  await disconnect?.();
  await db.stop();
}
