import { describe, expect, it } from 'vitest';
import { createScriptedRng, createSeededRng, rngForRolls } from '../rng/rng';
import { rollD20, rollD6, rollDice, rollDie, rollInRange } from './dice';

describe('rollDie', () => {
  it('maps the RNG range onto faces 1..sides', () => {
    expect(rollD20(createScriptedRng([0]))).toBe(1);
    expect(rollD20(createScriptedRng([0.999999]))).toBe(20);
    expect(rollD20(createScriptedRng([0.5]))).toBe(11);
    expect(rollD6(createScriptedRng([0]))).toBe(1);
    expect(rollD6(createScriptedRng([0.999999]))).toBe(6);
  });

  it('shows exactly the scripted faces', () => {
    for (let face = 1; face <= 20; face += 1) {
      expect(rollD20(rngForRolls([{ sides: 20, value: face }]))).toBe(face);
    }
    for (let face = 1; face <= 6; face += 1) {
      expect(rollD6(rngForRolls([{ sides: 6, value: face }]))).toBe(face);
    }
  });

  it('produces every face, and only valid faces, with a seeded RNG', () => {
    const rng = createSeededRng(123);
    const seen = new Set<number>();
    for (let i = 0; i < 2_000; i += 1) seen.add(rollD20(rng));
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it('is roughly uniform', () => {
    const rng = createSeededRng(99);
    const counts = [0, 0, 0, 0, 0, 0];
    const rolls = 60_000;
    for (let i = 0; i < rolls; i += 1) counts[rollD6(rng) - 1]! += 1;
    for (const count of counts) expect(Math.abs(count - rolls / 6)).toBeLessThan(rolls * 0.01);
  });

  it('rejects invalid dice', () => {
    expect(() => rollDie(0, createScriptedRng([0.5]))).toThrow(RangeError);
    expect(() => rollDie(2.5, createScriptedRng([0.5]))).toThrow(RangeError);
  });
});

describe('rollDice', () => {
  it('rolls several dice in order', () => {
    const rng = rngForRolls([
      { sides: 6, value: 2 },
      { sides: 6, value: 5 },
    ]);
    expect(rollDice(2, 'd6', rng)).toEqual([2, 5]);
  });

  it('rolls nothing for zero dice', () => {
    expect(rollDice(0, 'd6', createScriptedRng([]))).toEqual([]);
  });
});

describe('rollInRange', () => {
  it('covers both ends of the range', () => {
    expect(rollInRange(2, 5, createScriptedRng([0]))).toBe(2);
    expect(rollInRange(2, 5, createScriptedRng([0.999]))).toBe(5);
    expect(rollInRange(1, 1, createScriptedRng([0.7]))).toBe(1);
  });

  it('rejects an empty range', () => {
    expect(() => rollInRange(5, 2, createScriptedRng([0.5]))).toThrow(RangeError);
  });
});
