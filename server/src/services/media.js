import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import {
  S3Client,
  HeadBucketCommand,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export const localRoot = join(import.meta.dirname, '../../.media');
export const photoKey = /^products\/[0-9a-f-]{36}\.webp$/;
export const signatureKey = /^signatures\/[0-9a-f-]{36}\.png$/;
export const validKey =
  /^(?:products\/[0-9a-f-]{36}(?:-480)?\.webp|signatures\/[0-9a-f-]{36}\.png)$/;
export const photoURL = (key) => '/api/media/' + key.slice('products/'.length);
export const signatureURL = (key) => '/api/admin/' + key;
const thumb = (key) => key.replace('.webp', '-480.webp');

export function r2Storage(
  config,
  client = new S3Client({
    region: 'auto',
    endpoint: 'https://' + config.R2_ACCOUNT_ID + '.r2.cloudflarestorage.com',
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: {
      accessKeyId: config.R2_ACCESS_KEY_ID,
      secretAccessKey: config.R2_SECRET_ACCESS_KEY,
    },
  }),
) {
  const send = (Command, Key, extra) =>
    client.send(new Command({ Bucket: config.R2_BUCKET, Key, ...extra }), {
      abortSignal: AbortSignal.timeout(15000),
    });
  return {
    kind: 'r2',
    check: () => send(HeadBucketCommand),
    async put(key, bytes) {
      await send(PutObjectCommand, key, {
        Body: bytes,
        IfNoneMatch: '*',
        ContentType: key.endsWith('.png') ? 'image/png' : 'image/webp',
      });
    },
    async read(key) {
      try {
        const response = await send(GetObjectCommand, key);
        return Buffer.from(await response.Body.transformToByteArray());
      } catch (e) {
        if (e.name !== 'NoSuchKey' && e.$metadata?.httpStatusCode !== 404) throw e;
      }
    },
    remove: (key) => send(DeleteObjectCommand, key),
  };
}
function storage() {
  // Tests never use real credentials. Preview photos vanish with the process.
  if (env.isTest || (!env.isProd && process.env.MB_PREVIEW === '1')) {
    const data = new Map();
    return {
      kind: 'temporary',
      put: (k, v) => data.set(k, v),
      read: (k) => data.get(k),
      remove: (k) => data.delete(k),
    };
  }
  if (env.R2_BUCKET) return r2Storage(env);
  if (env.isProd) throw Error('R2 storage is required');
  return {
    kind: 'local',
    async put(key, bytes) {
      const path = join(localRoot, key);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, bytes, { flag: 'wx' });
    },
    async read(key) {
      try {
        return await readFile(join(localRoot, key));
      } catch (err) {
        if (err.code !== 'ENOENT') throw err;
      }
    },
    async remove(key) {
      try {
        await unlink(join(localRoot, key));
      } catch (err) {
        if (err.code !== 'ENOENT') throw err;
      }
    },
  };
}
const store = storage();
export const storageKind = store.kind;
export async function readMedia(key) {
  if (!validKey.test(key)) return;
  return store.read(key);
}
export async function removePhoto(key) {
  if (photoKey.test(key)) await Promise.all([store.remove(key), store.remove(thumb(key))]);
}
export async function invoiceSignature(url) {
  const key = url?.slice('/api/admin/'.length);
  if (signatureKey.test(key) && signatureURL(key) === url) return readMedia(key);
}

const formats = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'heif',
};
const invalid = () =>
  new AppError(
    400,
    'INVALID_IMAGE',
    'Choose a valid still JPG, PNG, WebP or AVIF up to 8 MB and 50 megapixels.',
  );
let processing = 0;
export const upload =
  (signature = false) =>
  async (req, res) => {
    const type = req.get('content-type')?.split(';')[0].toLowerCase();
    if (!Buffer.isBuffer(req.body) || !req.body.length || !Object.hasOwn(formats, type))
      throw invalid();
    if (processing >= 2)
      throw new AppError(
        429,
        'UPLOAD_BUSY',
        'Please retry in a moment. Other photos are being processed.',
      );
    processing++;
    try {
      let main, small;
      try {
        const image = sharp(req.body, { limitInputPixels: 50000000, failOn: 'error' });
        const meta = await image.metadata();
        if (
          meta.format !== formats[type] ||
          (meta.pages ?? 1) > 1 ||
          (meta.format === 'heif' && meta.compression !== 'av1')
        )
          throw invalid();
        // Auto-orient before discarding metadata (including GPS). Preserve transparency.
        const size = signature ? 360 : 1600;
        const resized = image
          .rotate()
          .resize(size, signature ? 180 : size, { fit: 'inside', withoutEnlargement: true });
        main = await (signature ? resized.png() : resized.webp({ quality: 82 })).toBuffer();
        if (!signature)
          small = await sharp(main)
            .resize(480, 600, { fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 80 })
            .toBuffer();
      } catch {
        throw invalid();
      }
      const id = randomUUID();
      const publicId = signature ? 'signatures/' + id + '.png' : 'products/' + id + '.webp';
      try {
        await store.put(publicId, main);
        if (small) await store.put(thumb(publicId), small);
      } catch {
        if (!signature) await removePhoto(publicId).catch(() => {});
        throw new AppError(502, 'UPLOAD_FAILED', 'Photo storage is unavailable. Please retry.');
      }
      res.status(201).json({
        publicId,
        url: signature ? signatureURL(publicId) : photoURL(publicId),
        bytes: main.length,
        storage: store.kind,
      });
    } finally {
      processing--;
    }
  };
export function serveMedia(signature = false) {
  return async (req, res) => {
    const key = (signature ? 'signatures/' : 'products/') + req.params.file;
    let bytes;
    try {
      bytes = await readMedia(key);
    } catch {
      throw new AppError(502, 'MEDIA_UNAVAILABLE', 'Image storage is unavailable.');
    }
    if (!bytes) throw new AppError(404, 'NOT_FOUND', 'Image not found.');
    res
      .set('Cache-Control', signature ? 'private, no-store' : 'public, max-age=31536000, immutable')
      .type(signature ? 'png' : 'webp')
      .send(bytes);
  };
}
