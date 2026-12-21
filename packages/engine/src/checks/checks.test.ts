import { describe, expect, it } from 'vitest';
import { rngForRolls } from '../rng/rng';
import type { Stats } from '../stats/stats';
import {
  DIFFICULTY,
  isValidDifficultyClass,
  resolveAbilityCheck,
  resolveD20,
  rollAbilityCheck,
} from './checks';

const hero: Stats = { strength: 2, dexterity: 2, charisma: 1, constitution: 2 };

describe('resolveD20', () => {
  it('adds the modifiers to the natural roll', () => {
    const result = resolveD20(10, [{ source: 'strength', value: 2 }], 15);
    expect(result).toMatchObject({ natural: 10, modifierTotal: 2, total: 12, target: 15 });
  });

  it('succeeds when the total reaches the target exactly', () => {
    expect(resolveD20(10, [{ source: 'charisma', value: 2 }], 12).outcome).toBe('success');
    expect(resolveD20(9, [{ source: 'charisma', value: 2 }], 12).outcome).toBe('failure');
  });

  it('treats natural 20 as a critical success even below the target', () => {
    const result = resolveD20(20, [{ source: 'curse', value: -5 }], 30);
    expect(result.total).toBe(15);
    expect(result.outcome).toBe('critical_success');
    expect(result.success).toBe(true);
  });

  it('treats natural 1 as a critical failure even above the target', () => {
    const result = resolveD20(1, [{ source: 'blessing', value: 15 }], 5);
    expect(result.total).toBe(16);
    expect(result.outcome).toBe('critical_failure');
    expect(result.success).toBe(false);
  });

  it('rejects impossible natural rolls', () => {
    expect(() => resolveD20(0, [], 10)).toThrow(RangeError);
    expect(() => resolveD20(21, [], 10)).toThrow(RangeError);
    expect(() => resolveD20(3.5, [], 10)).toThrow(RangeError);
  });
});

describe('ability checks', () => {
  it('uses the ability modifier against the DC', () => {
    const check = resolveAbilityCheck(11, hero, 'charisma', DIFFICULTY.medium);
    expect(check).toMatchObject({
      ability: 'charisma',
      natural: 11,
      modifiers: [{ source: 'charisma', value: 1 }],
      total: 12,
      target: 12,
      outcome: 'success',
    });
  });

  it('includes extra situational modifiers', () => {
    const check = resolveAbilityCheck(10, hero, 'dexterity', 15, [{ source: 'cover', value: 3 }]);
    expect(check.total).toBe(15);
    expect(check.success).toBe(true);
  });

  it('rolls the d20 from the injected RNG', () => {
    const check = rollAbilityCheck(rngForRolls([{ sides: 20, value: 7 }]), hero, 'dexterity', 10);
    expect(check).toMatchObject({ natural: 7, total: 9, outcome: 'failure' });
  });

  it('rejects difficulty classes outside 1–30', () => {
    expect(isValidDifficultyClass(12)).toBe(true);
    expect(isValidDifficultyClass(0)).toBe(false);
    expect(isValidDifficultyClass(31)).toBe(false);
    expect(isValidDifficultyClass(12.5)).toBe(false);
    expect(() => resolveAbilityCheck(10, hero, 'charisma', 99)).toThrow(RangeError);
  });
});
