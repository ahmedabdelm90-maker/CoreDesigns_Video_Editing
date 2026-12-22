import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { environment: 'node', include: ['tests-pg/**/*.pg.test.ts'], testTimeout: 120000, hookTimeout: 120000, fileParallelism: false } });
