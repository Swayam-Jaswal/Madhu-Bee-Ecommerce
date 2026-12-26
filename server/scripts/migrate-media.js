// Run explicitly on the computer that holds the development uploads.
// Stores file IDs and private signature PNGs in the target database. Repeating a migration is safe.
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { connectDb, disconnectDb } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { localRoot, imageKitStorage, storageKind, validKey } from '../src/services/media.js';

export async function copyMedia(dir, remote) {
  let copied = 0,
    existing = 0;
  for (const folder of ['products', 'signatures']) {
    const path = join(dir, folder);
    let files;
    try {
      files = await readdir(path, { withFileTypes: true });
    } catch (e) {
      if (e.code === 'ENOENT') continue;
      throw e;
    }
    for (const file of files) {
      const key = folder + '/' + file.name;
      if (!file.isFile() || !validKey.test(key)) continue;
      const bytes = await readFile(join(path, file.name));
      const before = await remote.read(key);
      if (before) {
        if (!before.equals(bytes)) throw Error('Existing object differs');
        existing++;
        continue;
      }
      await remote.put(key, bytes);
      if (!(await remote.read(key))?.equals(bytes)) throw Error('Verification failed');
      copied++;
    }
  }
  return { copied, existing };
}
if (import.meta.main) {
  if (storageKind !== 'imagekit') {
    console.error('Configure both ImageKit variables before migrating local photos.');
    process.exitCode = 1;
  } else {
    try {
      const target = imageKitStorage(env);
      await target.check();
      await connectDb();
      const { copied, existing } = await copyMedia(localRoot, target);
      console.log(
        copied +
          ' objects copied and verified. ' +
          existing +
          ' matching files skipped. Local files retained.',
      );
    } catch {
      console.error(
        'Migration stopped. Check ImageKit, database access, local files and conflicting keys. No existing files were overwritten.',
      );
      process.exitCode = 1;
    } finally {
      await disconnectDb();
    }
  }
}
