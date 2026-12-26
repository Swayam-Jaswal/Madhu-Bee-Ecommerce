import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdir, mkdtemp, unlink, rmdir, writeFile } from 'node:fs/promises';
import { copyMedia } from '../scripts/migrate-media.js';
import { beforeAll, expect, it } from 'vitest';
import express from 'express';
import sharp from 'sharp';
import { client, createUser, loggedInClient } from './helpers.js';
import { invoiceSignature, imageKitStorage, serveMedia } from '../src/services/media.js';
import { parseEnv } from '../src/config/env.js';

let owner, editor, user, png;
const photos = '/api/admin/uploads/photos';
const signatures = '/api/admin/uploads/signatures';
const send = (agent, path, data = png, mime = 'image/png') =>
  agent.post(path).type(mime).send(data);
beforeAll(async () => {
  owner = await loggedInClient(await createUser({ role: 'admin' }));
  user = await createUser({ role: 'catalog' });
  editor = await loggedInClient(user);
  png = await sharp({ create: { width: 1800, height: 2400, channels: 4, background: '#c7a55f' } })
    .png()
    .withMetadata()
    .toBuffer();
});
it('limits catalog permissions and ends old sessions when staff access changes', async () => {
  const member = await createUser();
  let agent = await loggedInClient(member);
  await send(agent, photos).expect(403);
  await owner.post('/api/admin/admins').send({ email: member.email, role: 'catalog' }).expect(204);
  await agent.get('/api/admin/products').expect(401);
  agent = await loggedInClient(member);
  await agent.get('/api/admin/products').expect(200);
  expect(
    (await owner.get('/api/admin/admins')).body.some(
      (x) => x.id === member.id && x.role === 'catalog',
    ),
  ).toBe(true);
  for (const path of ['orders', 'settings', 'admins', 'customers', 'stats', 'coupons']) {
    await agent.get('/api/admin/' + path).expect(403);
  }
  await agent.post('/api/admin/admins').send({ email: member.email }).expect(403);
  await send(agent, signatures).expect(403);
  await owner.delete('/api/admin/admins/' + member.id).expect(204);
  await agent.get('/api/admin/products').expect(401);
});
it('compresses photos, strips metadata, serves both sizes and preserves shared images', async () => {
  const p = (await send(editor, photos).expect(201)).body;
  const full = await client().get(p.url).expect(200);
  expect(full.headers['cache-control']).toContain('immutable');
  const meta = await sharp(full.body).metadata();
  expect(meta).toMatchObject({ width: 1200, height: 1600, format: 'webp' });
  expect(meta.exif).toBeUndefined();
  const small = await client().get(p.url.replace('.webp', '-480.webp')).expect(200);
  expect((await sharp(small.body).metadata()).width).toBe(450);
  const cat = (
    await editor
      .post('/api/admin/categories')
      .send({ name: 'Wax', slug: 'wax', image: p })
      .expect(201)
  ).body;
  const product = {
    category: cat.id,
    name: 'Jar',
    slug: 'jar',
    images: [{ ...p, alt: 'Jar candle' }],
    variants: [{ sku: 'JAR', price: 26000, mrp: 27000, stock: 2, weightGrams: 200 }],
  };
  const draft = (await editor.post('/api/admin/products').send(product).expect(201)).body;
  await client().get('/api/products/jar?preview=1').expect(404);
  await editor.get('/api/products/jar?preview=1').expect(200);
  await editor
    .patch('/api/admin/products/' + draft.id + '/publish')
    .send({ isActive: true })
    .expect(200);
  expect((await client().get('/api/products/jar').expect(200)).body.images[0].url).toBe(p.url);
  await editor.delete('/api/admin/products/' + draft.id).expect(204);
  await client().get(p.url).expect(200);
  await editor.delete('/api/admin/categories/' + cat.id).expect(204);
  await expect.poll(async () => (await client().get(p.url)).status).toBe(404);
});
it('keeps invoice signatures private and rejects them as catalog photos', async () => {
  const image = (await send(owner, signatures).expect(201)).body;
  await client().get(image.url).expect(401);
  await editor.get(image.url).expect(403);
  await owner.get(image.url).expect(200);
  const meta = await sharp(await invoiceSignature(image.url)).metadata();
  expect(meta.format).toBe('png');
  expect(meta.height).toBeLessThanOrEqual(180);
  await client()
    .get('/api/media/' + image.url.split('/').at(-1))
    .expect(404);
  await editor
    .post('/api/admin/categories')
    .send({ name: 'Pillar', slug: 'pillar', image })
    .expect(400);
});
it('rejects anonymous, excessive, mislabeled, invalid and vector uploads', async () => {
  await send(client(), photos).expect(401);
  await send(editor, photos, png, 'image/jpeg').expect(400);
  await send(editor, photos, Buffer.from('not an image')).expect(400);
  await send(editor, photos, Buffer.from('<svg/>'), 'image/svg+xml').expect(400);
  await send(editor, photos, Buffer.alloc(8388609)).expect(413);
});
const settings = {
  IMAGEKIT_URL_ENDPOINT: 'https://ik.imagekit.io/shop_test',
  IMAGEKIT_PRIVATE_KEY: 'private_test',
};

it('requires both ImageKit settings and validates the delivery origin', () => {
  const base = { NODE_ENV: 'development', MONGODB_URI: 'mongodb://localhost/test' };
  const endpoint = settings.IMAGEKIT_URL_ENDPOINT;
  for (const config of [
    { IMAGEKIT_URL_ENDPOINT: endpoint },
    { IMAGEKIT_PRIVATE_KEY: settings.IMAGEKIT_PRIVATE_KEY },
    { ...settings, IMAGEKIT_PRIVATE_KEY: 'public_test' },
    { ...settings, IMAGEKIT_URL_ENDPOINT: 'https://ik.imagekit.io.example.com/demo' },
    { ...settings, IMAGEKIT_URL_ENDPOINT: endpoint + '?x=1' },
  ])
    expect(parseEnv({ ...base, ...config }).problems).toBeTruthy();
  expect(
    parseEnv({ ...base, ...settings, IMAGEKIT_URL_ENDPOINT: endpoint + '/' }).env
      .IMAGEKIT_URL_ENDPOINT,
  ).toBe(endpoint);
  expect(parseEnv(base).env.IMAGEKIT_PRIVATE_KEY).toBeUndefined();
  expect(
    parseEnv({ ...base, NODE_ENV: 'production' }).problems.filter((x) => x.startsWith('IMAGEKIT_')),
  ).toHaveLength(2);
});

it('uses ImageKit multipart uploads, redirects both sizes without keys and removes by file ID', async () => {
  const name = crypto.randomUUID();
  const bytes = await sharp(png).resize(20).webp().toBuffer();
  const events = [];
  const remote = imageKitStorage(settings, async (input, init) => {
    // SDK probes FormData support with a local data URL before the first upload.
    if (input === 'data:,') return new Response();
    const req = new Request(input, init);
    const url = new URL(req.url);
    events.push(req.method + ' ' + url.host + url.pathname);
    if (url.host === 'ik.imagekit.io') {
      expect(req.headers.has('authorization')).toBe(false);
      expect(url.search).toBe('?tr=orig-true');
      return new Response(bytes);
    }
    expect(req.headers.get('authorization')).toMatch(/^Basic /);
    if (req.method === 'GET') return Response.json([]);
    if (req.method === 'DELETE') return new Response(null, { status: 204 });
    const form = await req.formData();
    expect(form.get('folder')).toBe('/madhu-bee/products');
    expect(form.get('overwriteFile')).toBe('false');
    expect(form.get('useUniqueFileName')).toBe('false');
    expect(Buffer.from(await form.get('file').arrayBuffer())).toEqual(bytes);
    const filePath = form.get('folder') + '/' + form.get('fileName');
    return Response.json({
      fileId: 'abc123',
      filePath,
      url: settings.IMAGEKIT_URL_ENDPOINT + filePath,
    });
  });
  await remote.check();
  const app = express();
  app.get('/api/media/:file', serveMedia(false, remote));
  for (const suffix of ['.webp', '-480.webp']) {
    const file = name + suffix;
    const key = 'products/' + file;
    await remote.put(key, bytes);
    const res = await client(app)
      .get('/api/media/' + file + '?tracking=x')
      .expect(302);
    expect(res.headers.location).toBe(settings.IMAGEKIT_URL_ENDPOINT + '/madhu-bee/' + key);
    expect(await remote.read(key)).toEqual(bytes);
    await remote.remove(key);
    expect(await remote.read(key)).toBeUndefined();
    await remote.remove(key);
  }
  const lifecycle = [
    'POST upload.imagekit.io/api/v1/files/upload',
    'GET ik.imagekit.io/shop_test/madhu-bee/products/' + name + '.webp',
    'DELETE api.imagekit.io/v1/files/abc123',
  ];
  expect(events).toEqual([
    'GET api.imagekit.io/v1/files',
    ...lifecycle,
    ...lifecycle.map((s) => s.replace('.webp', '-480.webp')),
  ]);
});

it('stores historical signature PNGs privately without contacting ImageKit', async () => {
  let calls = 0;
  const remote = imageKitStorage(settings, async () => {
    calls++;
    throw Error('Unexpected request');
  });
  const key = 'signatures/' + crypto.randomUUID() + '.png';
  await remote.put(key, png);
  expect((await remote.read(key)).equals(png)).toBe(true);
  expect(() => remote.cdnURL(key)).toThrow();
  await expect(remote.remove(key)).rejects.toThrow();
  expect(calls).toBe(0);
});

it('cleans up the returned file if the private key belongs to another ImageKit account', async () => {
  const key = 'products/' + crypto.randomUUID() + '.webp';
  const events = [];
  const remote = imageKitStorage(settings, async (input, init) => {
    if (input === 'data:,') return new Response();
    events.push(init.method);
    if (init.method === 'DELETE') return new Response(null, { status: 204 });
    return Response.json({
      fileId: 'different',
      filePath: '/madhu-bee/' + key,
      url: 'https://ik.imagekit.io/other/madhu-bee/' + key,
    });
  });
  await expect(remote.put(key, png)).rejects.toThrow('endpoint');
  expect(events).toEqual(['POST', 'DELETE']);
  expect(await remote.read(key)).toBeUndefined();
});
it('copies only managed local images, verifies bytes and safely resumes transfers', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mb-images-'));
  const key = 'products/' + crypto.randomUUID() + '.webp';
  const objects = new Map();
  const remote = { read: (key) => objects.get(key), put: (key, data) => objects.set(key, data) };
  try {
    await mkdir(join(dir, 'products'));
    await writeFile(join(dir, key), png);
    await writeFile(join(dir, 'products', 'other.txt'), 'ignore');
    expect(await copyMedia(dir, remote)).toEqual({ copied: 1, existing: 0 });
    expect(await copyMedia(dir, remote)).toEqual({ copied: 0, existing: 1 });
    objects.set(key, Buffer.from('different'));
    await expect(copyMedia(dir, remote)).rejects.toThrow('differs');
    expect(objects.size).toBe(1);
  } finally {
    await unlink(join(dir, key));
    await unlink(join(dir, 'products', 'other.txt'));
    await rmdir(join(dir, 'products'));
    await rmdir(dir);
  }
});
it('accepts still JPEG, WebP and AVIF and auto-rotates phone images', async () => {
  for (const format of ['jpeg', 'webp', 'avif']) {
    const img = sharp(png).resize(100, 150);
    if (format === 'jpeg') img.withMetadata({ orientation: 6 });
    const encoded = await img.toFormat(format).toBuffer();
    const result = (await send(editor, photos, encoded, 'image/' + format).expect(201)).body;
    const body = (await client().get(result.url).expect(200)).body;
    const info = await sharp(body).metadata();
    expect(info.width).toBe(format === 'jpeg' ? 150 : 100);
    expect(info.orientation).toBeUndefined();
  }
});
