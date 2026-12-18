import { dbNameFromUri } from '../src/config/db.js';

/**
 * Refuses to run tests unless MONGODB_URI_TEST names its own database, different from
 * MONGODB_URI's, and the name contains "test" — so tests can never clear real data.
 */
export function assertSafeTestDb({ MONGODB_URI, MONGODB_URI_TEST } = process.env) {
  if (!MONGODB_URI_TEST) {
    throw new Error(
      'MONGODB_URI_TEST is not set. Add it to the .env at the repo root (database madhubee_test).',
    );
  }
  const testDb = dbNameFromUri(MONGODB_URI_TEST);
  if (!testDb) {
    throw new Error(
      'MONGODB_URI_TEST must name a database, e.g. …mongodb.net/madhubee_test?retryWrites=true',
    );
  }
  if (!/test/i.test(testDb)) {
    throw new Error(`MONGODB_URI_TEST database "${testDb}" must contain "test" in its name.`);
  }
  if (MONGODB_URI && dbNameFromUri(MONGODB_URI) === testDb) {
    throw new Error('MONGODB_URI_TEST must use a different database from MONGODB_URI.');
  }
  return testDb;
}
