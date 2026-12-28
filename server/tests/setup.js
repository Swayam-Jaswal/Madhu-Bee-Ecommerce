import { afterAll, beforeAll, inject } from 'vitest';

// Runs before every test file: checks the test database, connects, and clears every collection
// (deleteMany keeps the indexes, so unique constraints still apply in tests).
const configuredUri = process.env.MONGODB_URI;
process.env.MONGODB_URI = inject('db');
process.env.EMAIL_TRANSPORT = 'console';
process.env.STOREFRONT_PREVIEW = 'false';
process.env.RAZORPAY_KEY_SECRET = crypto.randomUUID();
process.env.RAZORPAY_WEBHOOK_SECRET = crypto.randomUUID();
const { assertSafeTestDb } = await import('./guard.js');
assertSafeTestDb(process.env.MONGODB_URI, configuredUri);

const { default: mongoose } = await import('mongoose');
const { connectDb } = await import('../src/config/db.js');

beforeAll(async () => {
  await connectDb(process.env.MONGODB_URI);
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
});

afterAll(async () => {
  await mongoose.disconnect();
});
