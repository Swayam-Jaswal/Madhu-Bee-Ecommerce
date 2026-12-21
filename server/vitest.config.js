import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    environment: 'node',
    env: { NODE_ENV: 'test' },
    globalSetup: ['./tests/mongo.js'],
    setupFiles: ['./tests/setup.js'],
    include: ['tests/**/*.test.js'],
    fileParallelism: false, // Atlas free tier is rate-limited (spec §23)
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
