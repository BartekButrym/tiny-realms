import { describe, expect, it } from 'vitest';
import { createScriptedRng, createSeededRng, nextRandom, rngForRolls } from './rng';

describe('createSeededRng', () => {
  it('repeats the same sequence for the same seed', () => {
    const a = createSeededRng(42);
    const b = createSeededRng(42);
    const first = Array.from({ length: 5 }, a);
    expect(Array.from({ length: 5 }, b)).toEqual(first);
  });

  it('gives different sequences for different seeds', () => {
    expect(createSeededRng(1)()).not.toBe(createSeededRng(2)());
  });

  it('stays within [0, 1)', () => {
    const rng = createSeededRng(7);
    for (let i = 0; i < 10_000; i += 1) {
      const value = rng();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('createScriptedRng', () => {
  it('returns the values in order and throws when exhausted', () => {
    const rng = createScriptedRng([0.1, 0.9]);
    expect(rng()).toBe(0.1);
    expect(rng()).toBe(0.9);
    expect(() => rng()).toThrow(/exhausted/);
  });
});

describe('nextRandom', () => {
  it.each([1, -0.1, Number.NaN, Infinity])('rejects %s', (value) => {
    expect(() => nextRandom(() => value)).toThrow(RangeError);
  });
});

describe('rngForRolls', () => {
  it('refuses faces the die does not have', () => {
    expect(() => rngForRolls([{ sides: 6, value: 7 }])).toThrow(RangeError);
    expect(() => rngForRolls([{ sides: 20, value: 0 }])).toThrow(RangeError);
  });
});
