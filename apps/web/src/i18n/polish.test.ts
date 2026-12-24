import { describe, expect, it } from 'vitest';
import type { EnemyKind } from '@tiny-realms/engine';
import { en } from './en';
import { pl } from './pl';
import { plural } from './pl/plural';

type Leaf = { readonly path: string; readonly text: string };

/** Every text of a language with where it is; functions are left out, as they are tested below. */
function leaves(node: unknown, path = ''): Leaf[] {
  if (typeof node === 'string') return [{ path, text: node }];
  if (typeof node !== 'object' || node === null) return [];
  return Object.entries(node).flatMap(([key, value]) =>
    leaves(value, path === '' ? key : `${path}.${key}`),
  );
}

const POLISH = leaves(pl);
const found = (pattern: RegExp, among = POLISH) => among.filter(({ text }) => pattern.test(text));

describe('the hero in the Polish texts', () => {
  it('has no gender in what is said to them', () => {
    const verbs =
      /ł[ea]ś(?!\p{L})|ła?byś(?!\p{L})|win(?:iene|na)ś(?!\p{L})|byś \p{L}+ła?(?!\p{L})/iu;
    const states = /jesteś (?:już )?(?:gotow|pewn|rann|zmęczon|martw|zdrow|cał)[yaei]/iu;
    for (const gendered of [
      'Znalazłeś go',
      'zrobiłaś',
      'mogłabyś',
      'powinieneś',
      'gdybyś chciał',
    ]) {
      expect(gendered).toMatch(verbs);
    }
    expect(found(verbs)).toEqual([]);
    expect(found(states)).toEqual([]);
  });

  it('is not called by a word with a gender', () => {
    const words = 'wędrowcze|podróżniku|przybyszu|nieznajom[ya]|przyjaci(?:elu|ółko)|panie|pani';
    expect(found(new RegExp(`(?<!\\p{L})(?:${words})(?!\\p{L})`, 'iu'))).toEqual([]);
  });

  it('has no gender in what they say themselves', () => {
    // The replies are the texts the hero says; characters may well say "zgubiłem".
    const replies =
      /\.(?:replies\.\w+|accept|itWasMe|turnIn|onIt|give\w+|backSoon|askTo\w+|holdOn|letUs\w+|seeYouThere)$/;
    const said = POLISH.filter(({ path }) => replies.test(path));
    expect(said.length).toBeGreaterThan(25);
    expect(found(/ł[ea]m(?!\p{L})/iu, said)).toEqual([]);
  });
});

describe('the Polish texts', () => {
  it('are translated, all but names and signs', () => {
    const english = new Map(leaves(en).map(({ path, text }) => [path, text]));
    const same = POLISH.filter(({ path, text }) => english.get(path) === text);
    const names = ['Mira', 'Tiny Realms', 'W A S D', 'Shift', 'Esc'];
    const signs = /^(?:[A-Z?]|\d–\d)$/;
    expect(same.filter(({ text }) => !names.includes(text) && !signs.test(text))).toEqual([]);
  });

  it('count in Polish', () => {
    const coins = [0, 1, 2, 4, 5, 12, 14, 21, 22, 25, 112, 122].map(pl.labels.coins);
    expect(coins).toEqual([
      '0 monet',
      '1 moneta',
      '2 monety',
      '4 monety',
      '5 monet',
      '12 monet',
      '14 monet',
      '21 monet',
      '22 monety',
      '25 monet',
      '112 monet',
      '122 monety',
    ]);
    expect(plural(3, 'rzut', 'rzuty', 'rzutów')).toBe('rzuty');
    expect(pl.events.coinsAdded(1)).toBe('Zdobywasz 1 monetę.');
    expect(pl.events.levelUp(2, 1)).toBe('Osiągasz poziom 2! Dostajesz 1 punkt zdolności.');
  });

  it('put the enemies in the right case', () => {
    const { enemies } = pl;
    const nameless = (kind: EnemyKind) => ({ kind, name: null });
    const crab = { kind: 'crab', name: 'Klakmor' } as const;
    const mixed = [
      { kind: 'skull', count: 1 },
      { kind: 'bat', count: 2 },
    ] as const;
    expect(enemies.name(crab)).toBe('Klakmor');
    expect(enemies.name(nameless('ghost'))).toBe('Duch');
    expect(enemies.attack(crab)).toBe('Zaatakuj Klakmora');
    expect(enemies.attack({ kind: 'bat', name: 'Skrimla' })).toBe('Zaatakuj Skrimlę');
    expect(enemies.attack(nameless('skull'))).toBe('Zaatakuj czaszkę');
    expect(enemies.attacksMira(crab)).toBe('Klakmor atakuje Mirę');
    expect(enemies.group(mixed)).toBe('czaszka i 2 nietoperze');
    expect(enemies.fightWith(mixed)).toBe('Walka z czaszką i 2 nietoperzami');
    expect(enemies.ambush(mixed)).toBe('Atakują cię czaszka i 2 nietoperze!');
    expect(enemies.ambush([{ kind: 'ghost', count: 1 }])).toBe('Atakuje cię duch!');
  });
});
