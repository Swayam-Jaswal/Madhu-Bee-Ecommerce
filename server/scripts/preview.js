// Explicit, loopback-only preview. It never reads .env and cannot take payments.
// A separate port and database keep sample data and sessions apart from the shop.
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { once } from 'node:events';

if (process.env.NODE_ENV === 'production') throw Error('Local preview only');
const db = await MongoMemoryReplSet.create({
  binary: { version: '8.2.6', downloadDir: join(homedir(), '.cache', 'mongodb-binaries') },
  replSet: { count: 1 },
});
let server, disconnect;
try {
  const preview = {
    NODE_ENV: 'development',
    MONGODB_URI: db.getUri('preview'),
    EMAIL_TRANSPORT: 'console',
    APP_URL: 'http://127.0.0.1:4173',
    LOG_LEVEL: 'warn',
    MB_PREVIEW: '1',
  };
  for (const key of Object.keys(process.env)) {
    if (
      /^(RAZORPAY_|IMAGEKIT_|GOOGLE_|RESEND_|SESSION_SECRET|EMAIL_FROM|ADMIN_ALERT_EMAIL)/.test(key)
    )
      delete process.env[key];
  }
  Object.assign(process.env, preview);
  await promisify(execFile)(process.execPath, [join(import.meta.dirname, 'seed.js')], {
    env: process.env,
  });
  const { connectDb, disconnectDb } = await import('../src/config/db.js');
  const { createApp } = await import('../src/app.js');
  disconnect = disconnectDb;
  await connectDb();
  server = createApp({ serveClient: true }).listen(4173, '127.0.0.1');
  await once(server, 'listening');
  console.log(
    'Temporary preview at ' +
      preview.APP_URL +
      '. Payments disabled. Changes disappear on exit. Use sample data only.',
  );
  await new Promise((resolve) => {
    process.once('SIGTERM', resolve);
    process.once('SIGINT', resolve);
  });
} finally {
  server?.close();
  await disconnect?.();
  await db.stop();
}
