import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SOUNDS } from '../../apps/web/src/audio/sounds';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** `a-{b, c}.ogg` and `a-01..03.ogg` stand for several files. */
function expand(name: string): string[] {
  const braces = /\{([^}]*)\}/.exec(name);
  if (braces?.[1] !== undefined) {
    return braces[1].split(',').flatMap((part) => expand(name.replace(braces[0], part.trim())));
  }
  const range = /(\d+)\.\.(\d+)/.exec(name);
  if (range?.[1] === undefined || range[2] === undefined) return [name];
  const [whole, first, last] = range;
  return Array.from({ length: Number(last) - Number(first) + 1 }, (_, i) =>
    name.replace(whole, String(Number(first) + i).padStart(first.length, '0')),
  );
}

const files = readdirSync(`${ROOT}apps/web/public/assets`, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name !== '.gitkeep')
  .map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll('\\', '/'))
  .map((path) => path.slice(path.lastIndexOf('/public/assets/') + '/public/assets/'.length));

const rows = [
  ...readFileSync(`${ROOT}docs/ASSET_CREDITS.md`, 'utf8').matchAll(
    /^\| `((?:models|audio)\/[^`]+)`/gm,
  ),
].flatMap(([, name = '']) => expand(name));

describe('the files of the game', () => {
  it('all have a row in ASSET_CREDITS.md, and every row has its file', () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files.filter((file) => !rows.includes(file))).toEqual([]);
    expect(rows.filter((row) => !files.includes(row))).toEqual([]);
  });

  it('include every sound the game plays', () => {
    const played = Object.values(SOUNDS).flatMap((sound): readonly string[] => sound.files);
    expect(played.filter((url) => !files.includes(url.replace('/assets/', '')))).toEqual([]);
  });
});
