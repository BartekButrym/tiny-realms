import { describe, expect, it } from 'vitest';
import { applyDamage, createHitPoints, heal, isDefeated, isWounded, raiseMaxHitPoints } from './hp';

describe('hit points', () => {
  it('starts at full health', () => {
    expect(createHitPoints(20)).toEqual({ current: 20, max: 20 });
    expect(() => createHitPoints(0)).toThrow(RangeError);
  });

  it('takes damage and stops at 0', () => {
    const hp = createHitPoints(9);
    expect(applyDamage(hp, 4)).toEqual({ current: 5, max: 9 });
    expect(applyDamage(hp, 30)).toEqual({ current: 0, max: 9 });
    expect(isDefeated(applyDamage(hp, 9))).toBe(true);
    expect(isDefeated(applyDamage(hp, 8))).toBe(false);
  });

  it('heals up to the maximum', () => {
    const wounded = { current: 15, max: 20 };
    expect(heal(wounded, 3)).toEqual({ current: 18, max: 20 });
    expect(heal(wounded, 10)).toEqual({ current: 20, max: 20 });
    expect(isWounded(wounded)).toBe(true);
    expect(isWounded(createHitPoints(20))).toBe(false);
  });

  it('cannot heal a defeated character', () => {
    expect(heal({ current: 0, max: 20 }, 5)).toEqual({ current: 0, max: 20 });
    expect(isWounded({ current: 0, max: 20 })).toBe(false);
  });

  it('grows together with its maximum, except for a defeated character', () => {
    expect(raiseMaxHitPoints({ current: 7, max: 20 }, 22)).toEqual({ current: 9, max: 22 });
    expect(raiseMaxHitPoints({ current: 0, max: 20 }, 22)).toEqual({ current: 0, max: 22 });
    expect(() => raiseMaxHitPoints(createHitPoints(20), 18)).toThrow(RangeError);
  });

  it('rejects negative or fractional amounts', () => {
    expect(() => applyDamage(createHitPoints(5), -1)).toThrow(RangeError);
    expect(() => heal(createHitPoints(5), 1.5)).toThrow(RangeError);
  });

  it('does not mutate its input', () => {
    const hp = Object.freeze(createHitPoints(10));
    applyDamage(hp, 3);
    heal({ ...hp, current: 5 }, 1);
    expect(hp).toEqual({ current: 10, max: 10 });
  });
});
