import { afterAll, beforeAll, inject } from 'vitest';
import { assertSafeTestDb } from './guard.js';

// Runs before every test file: checks the test database, connects, and clears every collection
// (deleteMany keeps the indexes, so unique constraints still apply in tests).
process.env.MONGODB_URI_TEST = inject('db');
process.env.EMAIL_TRANSPORT = 'console';
assertSafeTestDb();

const { default: mongoose } = await import('mongoose');
const { connectDb } = await import('../src/config/db.js');

beforeAll(async () => {
  await connectDb(process.env.MONGODB_URI_TEST);
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
});

afterAll(async () => {
  await mongoose.disconnect();
});
