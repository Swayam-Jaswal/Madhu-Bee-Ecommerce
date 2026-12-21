import { homedir } from 'node:os';
import { join } from 'node:path';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
export default async function setup(project) {
  const db = await MongoMemoryReplSet.create({
    binary: { version: '8.2.6', downloadDir: join(homedir(), '.cache', 'mongodb-binaries') },
    replSet: { count: 1 },
  });
  project.provide('db', db.getUri('mb_test'));
  return async () => {
    await db.stop();
  };
}
