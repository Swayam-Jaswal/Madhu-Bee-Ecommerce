// Run explicitly on the computer that holds the development uploads.
// No database updates or local deletions. Repeating a migration is safe.
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { env } from '../src/config/env.js';
import { localRoot, r2Storage, storageKind, validKey } from '../src/services/media.js';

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
  if (storageKind !== 'r2') {
    console.error('Configure all four R2 variables before migrating local photos.');
    process.exitCode = 1;
  } else {
    try {
      const target = r2Storage(env);
      await target.check();
      const { copied, existing } = await copyMedia(localRoot, target);
      console.log(
        copied +
          ' objects copied and verified. ' +
          existing +
          ' matching files skipped. Local files retained.',
      );
    } catch {
      console.error(
        'Migration stopped. Check bucket access, local files and conflicting keys. No existing files were overwritten.',
      );
      process.exitCode = 1;
    }
  }
}
