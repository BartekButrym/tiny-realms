import { defineProject } from 'vitest/config';

export default defineProject({
  test: {
    name: 'engine',
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Game rules arrive in later stages; until then the project has no tests.
    passWithNoTests: true,
  },
});
