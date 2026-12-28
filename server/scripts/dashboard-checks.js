import assert from 'node:assert/strict';

// Runs only inside browser.js with its disposable replica set and synthetic accounts.
export async function checkDashboard({ page, url, click, managerEmail, orderId, visit, shot }) {
  const main = page.locator('main');
  const heading = (name) => main.getByRole('heading', { name, exact: true }).first().waitFor();
  const button = (label) => page.getByRole('button', { name: label, exact: true });
  const row = (value) => main.locator('tr').filter({ hasText: value });
  const dialog = page.getByRole('dialog');
  const save = async (target, method, path) => {
    const request = page.waitForResponse(
      (r) =>
        r.request().method() === method &&
        new URL(r.url()).pathname.startsWith('/api/admin/' + path),
    );
    await target.click();
    const response = await request;
    assert.ok(response.ok(), method + ' ' + path + ' ' + response.status());
  };
  const remove = async (locator, resource) => {
    page.once('dialog', (d) => d.accept());
    await save(locator.getByRole('button', { name: 'Delete', exact: true }), 'DELETE', resource);
    await locator.waitFor({ state: 'detached' });
  };
  for (const width of [320, 768, 1024]) {
    await visit('/admin', 'Overview', width);
    await visit('/admin/products', 'Products', width);
    await visit('/admin/products/new', 'New product', width);
    await visit('/admin/pages', 'Website pages', width);
    await visit('/admin/orders', 'Orders', width);
    await visit('/admin/support', 'Support', width);
  }
  for (const width of [1440, 390]) {
    // Simulate distinct devices behind the proxy in this loopback-only test.
    await page.setExtraHTTPHeaders({
      'X-Forwarded-For': width === 1440 ? '192.0.2.11' : '192.0.2.12',
    });
    console.log('Testing dashboard at', width);
    await visit('/admin', 'Overview', width);
    const open = async (name) => {
      if (width < 768) await click('Admin menu');
      await page
        .getByRole('navigation', { name: 'Admin', exact: true })
        .getByRole('link', { name: new RegExp('^' + name + '( |$)') })
        .click();
      await heading(name);
      const clipped = await main.evaluate(
        (el) =>
          Array.from(el.querySelectorAll('table')).filter(
            (t) => t.scrollWidth > t.parentElement.clientWidth + 1,
          ).length,
      );
      assert.equal(clipped, 0, name + ' has clipped columns at ' + width);
      console.log(name, width);
    };
    if (width === 1440) await shot('overview');
    const stats = page.waitForResponse((r) => r.url().endsWith('/stats?range=90d'));
    await click('90 days');
    assert.ok((await stats).ok());
    await click('Show as table');
    await main.locator('table').first().locator('tbody tr').nth(89).waitFor();
    const sidebar = page.locator('.admin > aside');
    const scroll = (top) =>
      page.evaluate((y) => globalThis.scrollTo({ top: y, behavior: 'instant' }), top);
    await scroll(800);
    assert.ok(await page.evaluate(() => globalThis.scrollY >= 800));
    assert.equal((await sidebar.boundingBox()).y, 0);
    if (width === 1440) {
      await page.setViewportSize({ width, height: 480 });
      await sidebar.getByRole('button', { name: 'Log out' }).scrollIntoViewIfNeeded();
      assert.ok(await sidebar.evaluate((el) => el.scrollTop > 0));
      assert.equal((await sidebar.boundingBox()).y, 0);
      await page.setViewportSize({ width, height: 900 });
    }
    await scroll(0);
    await click('Show chart');
    assert.ok((await main.locator('button[aria-label]').first().boundingBox()).width > 0);
    await open('Orders');
    await main.getByRole('button', { name: /^All / }).click();
    await main.getByRole('link', { name: 'View', exact: true }).first().click();
    await page.waitForURL(url + '/admin/orders/' + orderId);
    await main.getByRole('link', { name: 'Print packing slip' }).click();
    await heading('Packing slip');
    await page.goBack();
    await heading(/^MB-/);

    await open('Products');
    await main.getByLabel('Search', { exact: true }).fill('Honeycomb');
    const item = row('Classic Honeycomb Pillar');
    await item.locator('summary').click();
    await item.getByRole('button', { name: 'Duplicate' }).waitFor();
    await item.locator('summary').click();
    await item.getByRole('link', { name: 'Edit' }).click();
    await heading('Classic Honeycomb Pillar');
    await save(button('Duplicate'), 'POST', 'products/');
    await heading('Classic Honeycomb Pillar (copy)');
    assert.equal(await main.getByLabel('Published').isChecked(), false);
    page.once('dialog', (d) => d.accept());
    await save(button('Delete'), 'DELETE', 'products/');
    await heading('Products');

    await open('Categories');
    const category = 'Seasonal ' + width;
    await click('+ Add category');
    const name = main.getByLabel('Name *', { exact: true });
    assert.ok(await name.evaluate((el) => el === el.ownerDocument.activeElement));
    await name.fill(category);
    await save(button('Save category'), 'POST', 'categories');
    const collection = row(category);
    await collection.getByRole('button', { name: 'Edit' }).click();
    assert.equal(await name.inputValue(), category);
    await main.getByLabel('Description', { exact: true }).fill('Small batch candles');
    await save(button('Save category'), 'PUT', 'categories/');
    await heading('Add category');
    await remove(collection, 'categories/');

    await open('Coupons');
    const code = 'BEE' + width;
    await main.getByRole('link', { name: '+ Create coupon' }).click();
    await heading('Create coupon');
    await main.getByLabel('Code *', { exact: true }).fill(code);
    await save(button('Save'), 'POST', 'coupons');
    const coupon = row(code);
    await coupon.getByRole('link', { name: code }).click();
    await heading(code);
    await main.getByLabel('Percent *').fill('15');
    await save(button('Save'), 'PUT', 'coupons/');
    await coupon.getByText(/15% off/).waitFor();
    await save(coupon.getByRole('button', { name: 'Deactivate' }), 'PUT', 'coupons/');
    await coupon.getByRole('button', { name: 'Activate', exact: true }).waitFor();
    await remove(coupon, 'coupons/');

    await open('Customers');
    await main.getByLabel('Search customers').fill(managerEmail);
    await row(managerEmail).getByRole('link', { name: 'View' }).click();
    await heading('Catalog Editor');
    for (const action of ['Block', 'Unblock']) {
      await click(action);
      await save(dialog.getByRole('button', { name: action + ' customer' }), 'PATCH', 'customers/');
      await dialog.waitFor({ state: 'hidden' });
    }
    await button('Block').waitFor();

    const order = await (await page.request.get(url + '/api/orders/' + orderId)).json();
    assert.ok(order.orderNumber);
    await visit('/contact?order=' + order.orderNumber, 'We\u2019d love to hear from you', width);
    await main.locator('input[name=name]').fill('Browser Test');
    await main.locator('input[name=email]').fill('browser@example.test');
    assert.equal(await main.locator('input[name=orderNumber]').inputValue(), order.orderNumber);
    await main.locator('textarea[name=message]').fill('Can I get a gift note with this order?');
    await click('Send message');
    const reference = await main.locator('[role=status] strong').innerText();
    assert.match(reference, /^MBH-/);
    await visit('/admin', 'Overview', width);
    await main.getByRole('link', { name: 'Support (1 unread)' }).waitFor();
    await open('Support');
    await main.getByRole('button', { name: 'Unread 1' }).click();
    const enquiry = main.getByRole('link').filter({ hasText: reference });
    await enquiry.waitFor();
    await shot('inbox' + width);
    await save(enquiry, 'PATCH', 'support/');
    await heading(reference);
    assert.equal(
      await main.getByRole('link', { name: /View order MB-/ }).getAttribute('href'),
      '/admin/orders/' + orderId,
    );
    const reply = 'We can include a handwritten gift note. What would you like it to say?';
    await main.getByLabel('Your reply').fill(reply);
    page.once('dialog', (dialog) => dialog.dismiss());
    await main.getByRole('link', { name: /Support inbox/ }).click();
    assert.equal(await main.getByLabel('Your reply').inputValue(), reply);
    await main.getByLabel('Resolve after replying').check();
    await save(button('Save preview'), 'POST', 'support/');
    await main.getByText(reply, { exact: true }).waitFor();
    await page.reload();
    await main.getByText(reply, { exact: true }).waitFor();
    assert.ok(await button('Resolved').isDisabled());
    await shot('support' + width);
    if (width === 390) {
      const current = new URL(page.url());
      await visit(current.pathname, reference, 320);
      await shot('support320');
      await page.setViewportSize({ width, height: 900 });
    }
    await save(button('Open'), 'PATCH', 'support/');
    await main.getByRole('link', { name: /Support inbox/ }).click();
    await main.getByRole('button', { name: 'Unread 0' }).waitFor();
    await main.getByRole('button', { name: /^All / }).click();
    await main.getByLabel('Search enquiries').fill(reference);
    await enquiry.waitFor();
    await enquiry.click();
    await heading(reference);
    await main.getByRole('link', { name: /View order MB-/ }).click();
    await heading(order.orderNumber);
    await main.getByRole('link', { name: 'Support enquiries' }).click();
    await heading('Support');
    await enquiry.waitFor();
    assert.equal(new URL(page.url()).searchParams.get('orderNumber'), order.orderNumber);
    console.log('Support workflow passed at', width);

    await open('Website pages');
    const story = 'Our candle studio ' + width;
    await main.getByLabel('Story heading', { exact: true }).fill(story);
    const photo = main.locator('input[type=file]').first();
    await photo.setInputFiles('client/public/images/studio/jar-480.webp');
    await main.getByText(/1 uploaded/).waitFor();
    await save(button('Publish changes'), 'PUT', 'pages/about');
    await button('Discard').waitFor({ state: 'hidden' });
    await visit('/about', story, width);
    const cover = main.locator('img').first();
    assert.match(await cover.getAttribute('src'), /^\/api\/media\//);
    await cover.evaluate((image) => image.decode());
    await visit('/admin', 'Overview', width);
    await open('Settings');
    for (const [section, label, value] of [
      ['store', 'Legal name', 'Shop ' + width],
      ['grievance', 'Name', 'Support ' + width],
      ['shipping', 'Shipping fee (₹)', width === 1440 ? '70' : '85'],
      ['gst', 'Registered legal name', 'Test store ' + width],
      ['storefront', 'Announcement text', 'Seasonal candles ' + width],
      ['social', 'Instagram link', 'https://example.test/shop/' + width],
    ]) {
      const panel = main.locator('#' + section);
      await panel.getByLabel(label, { exact: true }).fill(value);
      await save(panel.getByRole('button', { name: 'Save' }), 'PUT', 'settings');
    }
    const inventory = main.locator('#inventory');
    const threshold = inventory.getByLabel('Low-stock alert level');
    const level = width === 1440 ? '6' : '7';
    await threshold.fill(level);
    await save(inventory.getByRole('button', { name: 'Save' }), 'PUT', 'settings');
    await page.reload();
    await heading('Settings');
    assert.equal(await threshold.inputValue(), level);
    assert.equal(
      await main.locator('#store').getByLabel('Legal name', { exact: true }).inputValue(),
      'Shop ' + width,
    );
    assert.equal(
      await main.locator('#grievance').getByLabel('Name', { exact: true }).inputValue(),
      'Support ' + width,
    );
    await open('Admins');
    await main.locator('input[type=email]').fill(managerEmail);
    await save(button('Add catalog editor'), 'POST', 'admins');
    const staff = row(managerEmail);
    await staff.waitFor();
    if (width === 1440) {
      await staff.getByRole('button', { name: 'Remove' }).click();
      await save(dialog.getByRole('button', { name: 'Remove access' }), 'DELETE', 'admins/');
      await staff.waitFor({ state: 'detached' });
    }
    console.log('Dashboard workflows passed at', width);
  }
}
