import { describe, expect, it } from 'vitest';
import {
  abilityModifier,
  armorClass,
  maxHitPoints,
  nonZeroModifiers,
  sumModifiers,
  type Stats,
} from './stats';

const hero: Stats = { strength: 2, dexterity: 2, charisma: 1, constitution: 2 };

describe('modifiers', () => {
  it('labels an ability modifier with its source', () => {
    expect(abilityModifier(hero, 'charisma')).toEqual({ source: 'charisma', value: 1 });
  });

  it('sums positive and negative modifiers', () => {
    expect(
      sumModifiers([
        { source: 'strength', value: 2 },
        { source: 'wounded', value: -3 },
      ]),
    ).toBe(-1);
    expect(sumModifiers([])).toBe(0);
  });

  it('drops zero modifiers from the breakdown', () => {
    expect(
      nonZeroModifiers([
        { source: 'strength', value: 0 },
        { source: 'charisma', value: 1 },
      ]),
    ).toEqual([{ source: 'charisma', value: 1 }]);
  });
});

describe('derived values', () => {
  it('gives the GDD sample hero 20 HP and AC 12', () => {
    expect(maxHitPoints(hero)).toBe(20);
    expect(armorClass(hero)).toBe(12);
  });

  it('scales HP with Constitution but never below 1', () => {
    expect(maxHitPoints({ ...hero, constitution: 0 })).toBe(16);
    expect(maxHitPoints({ ...hero, constitution: -2 })).toBe(12);
    expect(maxHitPoints({ ...hero, constitution: -20 })).toBe(1);
  });
});
