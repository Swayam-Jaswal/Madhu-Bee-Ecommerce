import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

mongoose.set('strictQuery', true);
mongoose.set('sanitizeFilter', true); // blocks $-operator injection in query filters

export async function connectDb(uri = env.MONGODB_URI) {
  await mongoose.connect(uri, {
    dbName: dbNameFromUri(uri) || (env.isProd ? 'madhubee' : 'madhubee_dev'),
    serverSelectionTimeoutMS: 10_000,
  });
  logger.info({ db: mongoose.connection.name }, 'MongoDB connected');
  return mongoose.connection;
}

export async function disconnectDb() {
  await mongoose.disconnect();
}

/** Mongo ping with a timeout; resolves true/false and never throws. */
export async function pingDb(timeoutMs = 2000) {
  if (mongoose.connection.readyState !== 1) return false;
  let timer;
  try {
    const ping = mongoose.connection.db.admin().command({ ping: 1 });
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('ping timeout')), timeoutMs);
    });
    await Promise.race([ping, timeout]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Database name from a MongoDB connection string (no network). */
export function dbNameFromUri(uri) {
  if (!uri) return '';
  const withoutScheme = uri.replace(/^mongodb(\+srv)?:\/\//, '');
  const afterScheme = withoutScheme.slice(withoutScheme.lastIndexOf('@') + 1); // skip credentials
  const slash = afterScheme.indexOf('/');
  if (slash === -1) return '';
  return decodeURIComponent(afterScheme.slice(slash + 1).split('?')[0]);
}
