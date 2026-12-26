import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import ImageKit from '@imagekit/nodejs';
import mongoose from 'mongoose';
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

// Keep stable shop URLs. Only product WebPs leave the server for ImageKit.
// File IDs make deletes precise even if the Media Library has similar names.
const MediaAsset = mongoose.model(
  'MediaAsset',
  new mongoose.Schema(
    {
      _id: String,
      fileId: String,
      signature: { type: Buffer, select: false },
    },
    { versionKey: false },
  ),
);

export function imageKitStorage(config, request = fetch) {
  const client = new ImageKit({
    privateKey: config.IMAGEKIT_PRIVATE_KEY,
    timeout: 15000,
    maxRetries: 0,
    logLevel: 'off',
    fetch: request,
  });
  const folder = '/madhu-bee/products';
  const endpoint = config.IMAGEKIT_URL_ENDPOINT;
  function cdnURL(key) {
    if (!validKey.test(key) || !key.startsWith('products/'))
      throw Error('Expected a product image');
    return endpoint + '/madhu-bee/' + key;
  }
  return {
    kind: 'imagekit',
    cdnURL,
    check: () => client.assets.list({ type: 'file', limit: 1 }),
    async put(key, bytes) {
      if (signatureKey.test(key)) {
        await MediaAsset.create({ _id: key, signature: bytes });
        return;
      }
      const url = cdnURL(key);
      const fileName = key.slice('products/'.length);
      const result = await client.files.upload({
        file: new File([bytes], fileName, { type: 'image/webp' }),
        fileName,
        folder,
        useUniqueFileName: false,
        overwriteFile: false,
      });
      if (!result.fileId) throw Error('Missing ImageKit file ID');
      try {
        if (result.url !== url || result.filePath !== folder + '/' + fileName) {
          throw Error('Check the ImageKit endpoint and account');
        }
        await MediaAsset.create({ _id: key, fileId: result.fileId });
      } catch (error) {
        await client.files.delete(result.fileId).catch(() => {});
        throw error;
      }
    },
    async read(key) {
      if (signatureKey.test(key)) {
        const asset = await MediaAsset.findById(key).select('+signature');
        return asset?.signature && Buffer.from(asset.signature);
      }
      // The migration compares the original bytes, without CDN recompression.
      const url = cdnURL(key);
      if (!(await MediaAsset.exists({ _id: key }))) return;
      const response = await request(url + '?tr=orig-true', {
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw Error('ImageKit verification failed');
      return Buffer.from(await response.arrayBuffer());
    },
    async remove(key) {
      cdnURL(key);
      const asset = await MediaAsset.findById(key);
      if (!asset?.fileId) return;
      try {
        await client.files.delete(asset.fileId);
      } catch (error) {
        if (error.status !== 404) throw error;
      }
      await MediaAsset.deleteOne({ _id: key, fileId: asset.fileId });
    },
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
  if (env.IMAGEKIT_URL_ENDPOINT) return imageKitStorage(env);
  if (env.isProd) throw Error('ImageKit storage is required');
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
      let saved = false;
      try {
        await store.put(publicId, main);
        saved = true;
        if (small) await store.put(thumb(publicId), small);
      } catch {
        if (saved && small) await store.remove(publicId).catch(() => {});
        throw new AppError(502, 'UPLOAD_FAILED', 'Photo storage is unavailable. Please retry.');
      }
      res.status(201).json({
        publicId,
        url: signature ? signatureURL(publicId) : photoURL(publicId),
        bytes: main.length,
        storage: signature && store.kind === 'imagekit' ? 'mongodb' : store.kind,
      });
    } finally {
      processing--;
    }
  };
export function serveMedia(signature = false, source = store) {
  return async (req, res) => {
    const key = (signature ? 'signatures/' : 'products/') + req.params.file;
    if (!validKey.test(key)) throw new AppError(404, 'NOT_FOUND', 'Image not found.');
    if (!signature && source.cdnURL) {
      return res.set('Cache-Control', 'public, max-age=3600').redirect(302, source.cdnURL(key));
    }
    let bytes;
    try {
      bytes = await source.read(key);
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
