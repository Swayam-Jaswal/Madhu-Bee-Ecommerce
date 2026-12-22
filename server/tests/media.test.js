import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdir, mkdtemp, unlink, rmdir, writeFile } from 'node:fs/promises';
import { copyMedia } from '../scripts/migrate-media.js';
import { beforeAll, expect, it } from 'vitest';
import sharp from 'sharp';
import { client, createUser, loggedInClient } from './helpers.js';
import { invoiceSignature, r2Storage } from '../src/services/media.js';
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
it('passes R2 object operations to the SDK and rejects incomplete configuration', async () => {
  const operations = [];
  const store = r2Storage(
    { R2_BUCKET: 'test-bucket' },
    {
      send: async (cmd) => {
        operations.push([
          cmd.constructor.name,
          cmd.input.Bucket,
          cmd.input.Key,
          cmd.input.ContentType,
        ]);
        return { Body: { transformToByteArray: async () => png } };
      },
    },
  );
  const key = 'products/photo.webp';
  await store.check();
  await store.put(key, png);
  expect((await store.read(key)).equals(png)).toBe(true);
  await store.remove(key);
  expect(operations).toEqual([
    ['HeadBucketCommand', 'test-bucket', undefined, undefined],
    ['PutObjectCommand', 'test-bucket', key, 'image/webp'],
    ['GetObjectCommand', 'test-bucket', key, undefined],
    ['DeleteObjectCommand', 'test-bucket', key, undefined],
  ]);
  expect(
    parseEnv({
      NODE_ENV: 'development',
      MONGODB_URI: 'mongodb://localhost/test',
      R2_BUCKET: 'test-bucket',
    }).problems,
  ).toBeTruthy();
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
