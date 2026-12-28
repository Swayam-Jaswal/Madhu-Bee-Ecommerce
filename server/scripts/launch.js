// Read-only readiness checks. Uses the configured database. No email, payment,
// account changes or creation of collections and indexes.
import mongoose from 'mongoose';
import { imageKitStorage } from '../src/services/media.js';
import { readFileSync } from 'node:fs';
import { env, parseEnv } from '../src/config/env.js';
import { dbNameFromUri } from '../src/config/db.js';
let missing = 0;
function check(label, ready) {
  if (!ready) missing++;
  console.log((ready ? 'OK    ' : 'CHECK ') + label);
}
check('Production environment selected', env.isProd);
check('Storefront preview disabled', !env.STOREFRONT_PREVIEW);
const config = parseEnv({ ...process.env, NODE_ENV: 'production' });
for (const msg of config.problems ?? []) check(msg, false);
check(
  'Matching Google client IDs at build and runtime',
  env.GOOGLE_CLIENT_ID && process.env.VITE_GOOGLE_CLIENT_ID === env.GOOGLE_CLIENT_ID,
);
if (env.IMAGEKIT_URL_ENDPOINT && !env.isTest) {
  try {
    await imageKitStorage(env).check();
    check('ImageKit media library reachable', true);
  } catch {
    check('ImageKit access. Verify the private key and media library permissions.', false);
  }
}
check('Resend API key configured', env.RESEND_API_KEY);
check('Live payment key selected', env.RAZORPAY_KEY_ID?.startsWith('rzp_live_'));
check(
  'Policy drafts replaced',
  !readFileSync(new URL('../../client/src/pages/copy.json', import.meta.url), 'utf8').includes(
    '[EDIT]',
  ),
);
let client;
try {
  client = new mongoose.mongo.MongoClient(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const db = client.db(
    dbNameFromUri(env.MONGODB_URI) || (env.isProd ? 'madhubee' : 'madhubee_dev'),
  );
  const settings = await db
    .collection('settings')
    .findOne({ _id: 'store' }, { projection: { store: 1, storefront: 1 } });
  check('Configured database reachable', true);
  const store = settings?.store;
  const filled = (obj, keys) => keys.every((k) => obj?.[k]?.trim());
  check('Store contact and business name', filled(store, ['legalName', 'email', 'phone']));
  check('Shipping origin', filled(store?.address, ['line1', 'city', 'state', 'pincode']));
  check('Grievance contact', filled(store?.grievanceOfficer, ['name', 'email', 'phone']));
  check(
    'Verified active admin',
    await db
      .collection('users')
      .findOne(
        { role: 'admin', emailVerified: true, isBlocked: false, deletedAt: null },
        { projection: { _id: 1 } },
      ),
  );
  const categories = await db.collection('categories').distinct('_id', { isActive: true });
  const active = { isActive: true, category: { $in: categories } };
  const catalog = db.collection('products');
  check(
    'In-stock item in a visible category',
    await catalog.findOne(
      {
        ...active,
        variants: { $elemMatch: { isActive: true, price: { $gt: 0 }, stock: { $gt: 0 } } },
      },
      { projection: { _id: 1 } },
    ),
  );
  const incomplete = await catalog.countDocuments({
    ...active,
    $or: [
      { 'images.0': { $exists: false } },
      { 'images.url': /^\/images\/candles\// },
      { images: { $elemMatch: { $or: [{ alt: { $exists: false } }, { alt: /^\s*$/ }] } } },
    ],
  });
  check('Sample art replaced and photos have alt text', !incomplete);
  console.log(
    'Orders are ' +
      (!env.STOREFRONT_PREVIEW && settings?.storefront?.storeOpen
        ? 'enabled in store settings.'
        : 'paused.'),
  );
} catch (error) {
  const codes = Array.from(
    error.reason?.servers?.values() ?? [],
    (node) => node.error?.cause?.code,
  );
  const tls = codes.some((code) => code?.startsWith('ERR_SSL_'));
  check(
    tls
      ? 'Database TLS connection failed. Review Atlas network access and cluster status.'
      : 'Database access and configuration',
    false,
  );
} finally {
  await client?.close();
}
console.log(
  missing +
    ' checks need review. Always verify provider delivery, refunds, backups and capacity separately.',
);
if (missing) process.exitCode = 1;
