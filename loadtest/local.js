// Never read the shop's .env or target a remote host. Each virtual shopper uses its own
// loopback address and pauses between requests, with normal application limits enabled.
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { request } from 'node:http';
const db = await MongoMemoryReplSet.create({
  binary: { version: '8.2.6', downloadDir: join(homedir(), '.cache', 'mongodb-binaries') },
  replSet: { count: 1 },
});
const url = 'http://127.0.0.1:4220';
Object.assign(process.env, {
  MONGODB_URI: db.getUri('load_test'),
  NODE_ENV: 'test',
  EMAIL_TRANSPORT: 'console',
  APP_URL: url,
});
let http, disconnect;
try {
  await promisify(execFile)(
    process.execPath,
    [join(import.meta.dirname, '../server/scripts/seed.js')],
    {
      env: {
        ...process.env,
        NODE_ENV: 'development',
        LOG_LEVEL: 'silent',
      },
    },
  );
  const { connectDb, disconnectDb } = await import('../server/src/config/db.js');
  disconnect = disconnectDb;
  await connectDb();
  const { createApp } = await import('../server/src/app.js');
  http = createApp({ serveClient: true }).listen(4220, '127.0.0.1');
  await once(http, 'listening');
  const detail = '/api/products/classic-honeycomb-pillar';
  const product = await (await fetch(url + detail)).json();
  const body = JSON.stringify({
    items: [{ productId: product.id, variantId: product.variants[0].id, qty: 1 }],
  });
  const durations = [];
  let errors = 0;
  const end = Date.now() + 120000;
  console.log('Starting 50 local shoppers');
  await Promise.all(
    Array.from({ length: 50 }, async (_, i) => {
      await delay(i * 40);
      for (let n = 0; Date.now() < end; n++) {
        const path = ['/api/products', detail, '/api/cart/quote'][n % 3];
        const post = path.endsWith('quote');
        const start = performance.now();
        try {
          await new Promise((resolve, reject) => {
            const req = request(
              url + path,
              {
                localAddress: '127.0.0.' + (i + 2),
                method: post ? 'POST' : 'GET',
                headers: { Origin: url, 'Content-Type': 'application/json' },
                timeout: 10000,
              },
              (r) => {
                r.resume();
                r.on('end', () =>
                  r.statusCode === 200 ? resolve() : reject(Error(String(r.statusCode))),
                );
              },
            );
            req.on('timeout', () => req.destroy(Error('timeout'))).on('error', reject);
            req.end(post ? body : undefined);
          });
        } catch (e) {
          if (!errors) console.error(e.message);
          errors++;
        }
        durations.push(performance.now() - start);
        await delay(2000);
      }
    }),
  );
  durations.sort((a, b) => a - b);
  const p95 = durations[Math.ceil(durations.length * 0.95) - 1];
  console.log({ requests: durations.length, errors, p95ms: Math.round(p95) });
  if (p95 >= 300 || errors) process.exitCode = 1;
} finally {
  http?.close();
  await disconnect?.();
  await db.stop();
}
