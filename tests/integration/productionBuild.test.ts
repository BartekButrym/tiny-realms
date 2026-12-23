import { fileURLToPath } from 'node:url';
import { build, type Rolldown } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** What only a development build may have (apps/web/src/dev). */
const DEV_ONLY = ['__tinyRealms', 'setBridge', 'URLSearchParams(search)'];

describe('the production build', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('has no development shortcuts', { timeout: 60_000 }, async () => {
    // As `npm run build` has it; Vitest sets it to "test", which would make this a development build.
    vi.stubEnv('NODE_ENV', 'production');
    const root = fileURLToPath(new URL('../../apps/web', import.meta.url));
    const result = await build({
      root,
      mode: 'production',
      logLevel: 'silent',
      // Nothing is written: `npm run build` keeps its own output. Names stay readable.
      build: { write: false, minify: false, copyPublicDir: false },
    });
    const { output } = result as Rolldown.RolldownOutput;
    const code = output.map((file) => (file.type === 'chunk' ? file.code : '')).join('\n');
    expect(code.includes('Tiny Realms')).toBe(true);
    expect(DEV_ONLY.filter((shortcut) => code.includes(shortcut))).toEqual([]);
  });
});
