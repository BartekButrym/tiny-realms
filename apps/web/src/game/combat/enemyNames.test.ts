import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '@tiny-realms/engine';
import { ENEMY_NAMES } from './enemyNames';

describe('the names of the enemies', () => {
  const names = Object.values(ENEMY_NAMES);

  it('are there for every enemy but the ghost, and for nobody else', () => {
    const ids = Object.values(ENCOUNTERS).flatMap(({ enemies }) => enemies.map(({ id }) => id));
    expect(Object.keys(ENEMY_NAMES).sort()).toEqual(ids.filter((id) => id !== 'fen_ghost').sort());
  });

  it('are all different, and can be declined in Polish', () => {
    expect(new Set(names).size).toBe(names.length);
    expect(names.filter((name) => !/^[A-Z][a-z]*[a-z](?<![eiouy])$/.test(name))).toEqual([]);
  });
});
