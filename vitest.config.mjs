import { defineConfig } from 'vitest/config';
import { sdkAlias } from './scripts/sdk-alias.mjs';

export default defineConfig({
  resolve: { alias: sdkAlias },
  test: { include: ['packages/**/*.test.ts', 'tests/**/*.test.ts'] },
});
