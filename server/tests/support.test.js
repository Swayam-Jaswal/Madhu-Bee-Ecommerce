import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { client, createUser, loggedInClient } from './helpers.js';
import { SupportTicket } from '../src/models/SupportTicket.js';
import { Order } from '../src/models/Commerce.js';
import { supportAddress } from '../../shared/support.js';

vi.mock('../src/config/env.js', async (original) => ({
  env: {
    ...(await original()).env,
    EMAIL_TRANSPORT: 'resend',
    RESEND_API_KEY: 'offline-test-only',
    ADMIN_ALERT_EMAIL: 'owner@example.com',
  },
}));

const form = {
  name: 'Asha',
  email: 'SHOPPER@example.com',
  orderNumber: 'mb-100001',
  message: 'Can I change <b>my order</b>?',
  phone: '+91 90000 00000',
};
const path = '/api/admin/support';
const admin = async () => loggedInClient(await createUser({ role: 'admin' }));
const sent = [];
let offline;
beforeEach(async () => {
  await SupportTicket.deleteMany({});
  offline = false;
  sent.length = 0;
  vi.stubGlobal('fetch', async (_url, options) => {
    sent.push({
      ...JSON.parse(options.body),
      key: new Headers(options.headers).get('idempotency-key'),
    });
    return offline
      ? Response.json({ message: 'outage' }, { status: 503 })
      : Response.json({ id: 'test' });
  });
});
afterEach(() => vi.unstubAllGlobals());
async function submit(overrides = {}) {
  const result = await client()
    .post('/api/contact')
    .send({ ...form, ...overrides })
    .expect(201);
  expect(result.body).toEqual({ reference: expect.stringMatching(/^MBH-[0-9A-F]{12}$/) });
  return SupportTicket.findOne({ reference: result.body.reference }).lean();
}

it('accepts public enquiries, sends a safe receipt and routes the escaped original to the owner', async () => {
  const ticket = await submit();
  expect(ticket).toMatchObject({
    email: 'shopper@example.com',
    orderNumber: 'MB-100001',
    phone: '9000000000',
    status: 'open',
    unread: true,
    alert: 'sent',
    acknowledgement: 'sent',
  });
  expect(sent).toHaveLength(2);
  const receipt = sent.find((mail) => mail.to === ticket.email);
  const alert = sent.find((mail) => mail.to === 'owner@example.com');
  expect(receipt.from).toBe('Madhu-Bee Support <' + supportAddress + '>');
  expect(receipt.reply_to).toBe(supportAddress);
  expect(receipt.text).toContain(ticket.reference);
  expect(receipt.text).not.toContain(ticket.orderNumber);
  expect(receipt.text).not.toContain(form.message);
  expect(alert.reply_to).toBe(ticket.email);
  expect(alert.html).toContain('/admin/support/' + ticket._id);
  expect(alert.html).toContain('&lt;b&gt;my order&lt;/b&gt;');
  expect(receipt.key).not.toBe(alert.key);
});

it('traps bots and invalid messages and limits repeated requests to one address', async () => {
  await client().post('/api/contact').send({ website: 'bot' }).expect(204);
  await client()
    .post('/api/contact')
    .send({ ...form, message: '  ' })
    .expect(400);
  expect(await SupportTicket.countDocuments()).toBe(0);
  expect(sent).toHaveLength(0);
  const app = client();
  for (let n = 0; n < 6; n++) {
    await app
      .post('/api/contact')
      .set('X-Forwarded-For', '192.0.2.' + (n + 1))
      .send(form)
      .expect(n === 5 ? 429 : 201);
  }
  expect(await SupportTicket.countDocuments()).toBe(5);
});

it('keeps inbox and send access away from guests, customers and catalog editors', async () => {
  const ticket = await submit();
  for (const [actor, status] of [
    [client(), 401],
    [await loggedInClient(await createUser()), 403],
    [await loggedInClient(await createUser({ role: 'catalog' })), 403],
  ]) {
    await actor.get(path).expect(status);
    await actor.get(path + '/counts').expect(status);
    await actor.get(path + '/' + ticket._id).expect(status);
    await actor
      .patch(path + '/' + ticket._id)
      .send({ unread: false })
      .expect(status);
    await actor
      .post(path + '/' + ticket._id + '/replies')
      .send({ text: 'Hello', revision: 0 })
      .expect(status);
  }
  expect(sent).toHaveLength(2);
});

it('filters the shared inbox, tracks unread and only links an order with the matching email', async () => {
  const a = await admin();
  const order = await Order.create({
    orderNumber: 'MB-100001',
    customer: { email: 'shopper@example.com' },
  });
  const one = await submit();
  const two = await submit({ email: 'other@example.com' });
  const url = path + '/' + one._id;
  expect((await a.get(url)).body.orderId).toBe(order.id);
  expect((await a.get(path + '/' + two._id)).body.orderId).toBeNull();
  await a.patch(url).send({ unread: false }).expect(204);
  expect((await a.get(path + '/counts')).body).toMatchObject({ all: 2, open: 2, unread: 1 });
  const list = (await a.get(path + '?status=unread&limit=1')).body;
  expect(list.total).toBe(1);
  expect(list.items[0].reference).toBe(two.reference);
  expect(list.items[0].replies).toBeUndefined();
  expect((await a.get(path + '?q=shopper')).body.total).toBe(1);
  expect((await a.get(path + '?q=' + one.reference)).body.total).toBe(1);
  expect((await a.get(path + '?orderNumber=MB-100001')).body.total).toBe(2);
  await a.patch(url).send({ status: 'anything', revision: 0 }).expect(400);
  await a.patch(url).send({ status: 'resolved', revision: 0 }).expect(200);
  await a.patch(url).send({ status: 'open', revision: 0 }).expect(409);
  await a.patch(url).send({ status: 'open', revision: 1 }).expect(200);
  await a.patch(url).send({ unread: true }).expect(204);
  expect((await a.get(path + '/counts')).body.unread).toBe(2);
});

it('sends from support to the recorded address once even for concurrent submissions', async () => {
  const a = await admin();
  const ticket = await submit();
  const url = path + '/' + ticket._id + '/replies';
  const body = { text: 'Your parcel <left> today.', revision: 0 };
  await a
    .post(url)
    .send({ ...body, to: 'other@example.com' })
    .expect(400);
  await a
    .post(url)
    .send({ ...body, text: ' ' })
    .expect(400);
  await a
    .post(url)
    .send({ ...body, text: 'a'.repeat(4001) })
    .expect(400);
  const responses = await Promise.all([a.post(url).send(body), a.post(url).send(body)]);
  expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
  const result = responses.find((r) => r.status === 201).body;
  expect(result).toMatchObject({ status: 'in_progress', unread: false });
  expect(result.replies[0]).toMatchObject({ text: body.text, delivery: 'sent' });
  expect(result.replies[0].by).toBeUndefined();
  expect(sent).toHaveLength(3);
  const mail = sent.at(-1);
  expect(mail).toMatchObject({
    from: 'Madhu-Bee Support <' + supportAddress + '>',
    reply_to: supportAddress,
    to: ticket.email,
  });
  expect(mail.html).toContain('&lt;left&gt;');
  expect(mail.subject).toContain(ticket.reference);
  const resolved = await a
    .post(url)
    .send({ text: 'All done', revision: result.revision, resolve: true })
    .expect(201);
  expect(resolved.body.status).toBe('resolved');
  expect(resolved.body.replies).toHaveLength(2);
});

it('retains enquiries and attempts on provider errors, then retries with the same send key', async () => {
  const a = await admin();
  offline = true;
  const ticket = await submit();
  expect(ticket).toMatchObject({ acknowledgement: 'unconfirmed', alert: 'unconfirmed' });
  const url = path + '/' + ticket._id;
  const data = { text: 'Hello', revision: 0, resolve: true };
  await a
    .post(url + '/replies')
    .send(data)
    .expect(502);
  const failed = (await a.get(url)).body;
  expect(failed.status).toBe('open');
  expect(failed.replies[0].delivery).toBe('unconfirmed');
  offline = false;
  const result = await a
    .post(url + '/replies')
    .send({ ...data, revision: failed.revision })
    .expect(201);
  expect(result.body.replies).toHaveLength(1);
  expect(result.body.status).toBe('resolved');
  expect(sent.at(-1).key).toBeTruthy();
  expect(sent.at(-1).key).toBe(sent.at(-2).key);
});
