import { fileURLToPath } from 'node:url';
import { build, type Rolldown } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** What only a development build may have (apps/web/src/dev). */
const DEV_ONLY = ['__tinyRealms', 'setBridge', 'URLSearchParams(search)'];

/** What talks to the server (apps/web/src/api). */
const SERVER_ONLY = ['Health check failed', 'The Game Master failed'];

async function buildCode(mode: 'production' | 'pages'): Promise<string> {
  // As `npm run build` has it; Vitest sets it to "test", which would make this a development build.
  vi.stubEnv('NODE_ENV', 'production');
  const root = fileURLToPath(new URL('../../apps/web', import.meta.url));
  const result = await build({
    root,
    mode,
    logLevel: 'silent',
    // Nothing is written: `npm run build` keeps its own output. Names stay readable.
    build: { write: false, minify: false, copyPublicDir: false },
  });
  const { output } = result as Rolldown.RolldownOutput;
  return output.map((file) => (file.type === 'chunk' ? file.code : '')).join('\n');
}

describe('the production build', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('has no development shortcuts', { timeout: 60_000 }, async () => {
    const code = await buildCode('production');
    expect(code.includes('Tiny Realms')).toBe(true);
    expect(DEV_ONLY.filter((shortcut) => code.includes(shortcut))).toEqual([]);
    expect(SERVER_ONLY.filter((text) => !code.includes(text))).toEqual([]);
  });

  it(
    'for GitHub Pages works in a subfolder and without a server',
    { timeout: 60_000 },
    async () => {
      const code = await buildCode('pages');
      expect(code.includes('/tiny-realms/')).toBe(true);
      // A path from the root of the site would miss the folder of the game.
      expect(code.match(/["'`]\/assets\/[^"'`]*/g) ?? []).toEqual([]);
      expect(DEV_ONLY.filter((shortcut) => code.includes(shortcut))).toEqual([]);
      expect(SERVER_ONLY.filter((text) => code.includes(text))).toEqual([]);
    },
  );
});
