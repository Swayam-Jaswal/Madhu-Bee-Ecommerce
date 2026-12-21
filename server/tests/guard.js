import { dbNameFromUri } from '../src/config/db.js';

// Only the ephemeral loopback database created by the Vitest global fixture may be cleared.
export function assertSafeTestDb(uri, configuredUri) {
  if (!uri) throw Error('Test fixture not set');
  const db = dbNameFromUri(uri);
  if (!db) throw Error('Fixture must name a database');
  if (db === dbNameFromUri(configuredUri)) throw Error('Tests must use a different database');
  if (!/^mongodb:\/\/127\.0\.0\.1:\d+\/mb_test(?:\?|$)/.test(uri))
    throw Error('Expected a disposable local mb_test database');
  return db;
}
