import fs from 'node:fs';
import { defineConfig } from 'vitest/config';

// One .env at the repo root (spec §19). Tests read only MONGODB_URI_TEST (tests/setup.js).
const rootEnv = new URL('../.env', import.meta.url);
if (fs.existsSync(rootEnv)) process.loadEnvFile(rootEnv);

export default defineConfig({
  test: {
    environment: 'node',
    env: { NODE_ENV: 'test' },
    setupFiles: ['./tests/setup.js'],
    include: ['tests/**/*.test.js'],
    fileParallelism: false, // Atlas free tier is rate-limited (spec §23)
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
