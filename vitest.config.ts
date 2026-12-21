import { defineConfig } from 'vitest/config';

// Each workspace defines its own test environment (jsdom for web, node elsewhere).
export default defineConfig({
  test: {
    projects: [
      'apps/web/vite.config.ts',
      'apps/server/vitest.config.ts',
      'packages/shared/vitest.config.ts',
      'packages/engine/vitest.config.ts',
      'tests/integration/vitest.config.ts',
    ],
  },
});
