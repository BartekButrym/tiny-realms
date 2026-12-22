import { describe, expect, it } from 'vitest';
import { ABILITY_CAP, LEVEL_XP, PLAYER_START_STATS } from '../game/config';
import { createInitialGameState } from '../game/state';
import type { PlayerState } from '../game/types';
import type { Ability } from '../stats/stats';
import {
  MAX_LEVEL,
  gainXp,
  levelForXp,
  levelProgress,
  maxHitPoints,
  raiseAbility,
  restoreProgress,
  spentAbilityPoints,
} from './progression';

const hero: PlayerState = createInitialGameState().player;
const spent = (patch: Partial<Record<Ability, number>> = {}) => ({
  strength: 0,
  dexterity: 0,
  charisma: 0,
  constitution: 0,
  ...patch,
});

describe('levels', () => {
  it('come at the thresholds, not a point earlier', () => {
    expect(LEVEL_XP).toEqual([0, 100, 250, 450, 700]);
    expect(MAX_LEVEL).toBe(5);
    for (const [xp, level] of [
      [0, 1],
      [99, 1],
      [100, 2],
      [249, 2],
      [250, 3],
      [449, 3],
      [450, 4],
      [699, 4],
      [700, 5],
      [9999, 5],
    ] as const) {
      expect(levelForXp(xp), `${xp} XP`).toBe(level);
    }
  });

  it('refuse XP that cannot be', () => {
    expect(() => levelForXp(-1)).toThrow(RangeError);
    expect(() => levelForXp(1.5)).toThrow(RangeError);
    expect(() => gainXp(hero, -5)).toThrow(RangeError);
  });

  it('tell how far the next one is', () => {
    expect(levelProgress(0)).toEqual({ level: 1, current: 0, needed: 100 });
    expect(levelProgress(100)).toEqual({ level: 2, current: 0, needed: 150 });
    expect(levelProgress(249)).toEqual({ level: 2, current: 149, needed: 150 });
    expect(levelProgress(700)).toEqual({ level: 5, current: 0, needed: null });
  });
});

describe('max HP', () => {
  it('is 16 + 2 × Constitution + 2 × (level − 1)', () => {
    expect([1, 2, 3, 4, 5].map((level) => maxHitPoints(PLAYER_START_STATS, level))).toEqual([
      20, 22, 24, 26, 28,
    ]);
    expect(maxHitPoints({ ...PLAYER_START_STATS, constitution: 3 }, 2)).toBe(24);
  });

  it('never falls below 1', () => {
    expect(maxHitPoints({ ...PLAYER_START_STATS, constitution: 0 }, 1)).toBe(16);
    expect(maxHitPoints({ ...PLAYER_START_STATS, constitution: -20 }, 1)).toBe(1);
  });
});

describe('gaining XP', () => {
  it('below the threshold changes only the XP', () => {
    expect(gainXp(hero, 99)).toEqual({ ...hero, xp: 99 });
  });

  it('gives a point and 2 HP, also to a wounded hero', () => {
    const wounded = { ...hero, hp: { current: 7, max: 20 } };
    expect(gainXp(wounded, 100)).toEqual({
      ...wounded,
      xp: 100,
      level: 2,
      unspentPoints: 1,
      hp: { current: 9, max: 22 },
    });
  });

  it('can bring several levels at once, the same as step by step', () => {
    const atOnce = gainXp(hero, 450);
    expect(atOnce).toMatchObject({ level: 4, unspentPoints: 3, hp: { current: 26, max: 26 } });
    expect(gainXp(gainXp(gainXp(hero, 100), 150), 200)).toEqual(atOnce);
  });

  it('goes on after the last level, without another one', () => {
    const top = gainXp(hero, 700);
    expect(gainXp(top, 500)).toEqual({ ...top, xp: 1200 });
  });
});

describe('raising an ability', () => {
  const ready = gainXp({ ...hero, hp: { current: 5, max: 20 } }, 100);

  it('spends a point', () => {
    expect(raiseAbility(ready, 'charisma')).toEqual({
      ...ready,
      unspentPoints: 0,
      stats: { ...ready.stats, charisma: 2 },
    });
  });

  it('raises max and current HP by 2 with Constitution', () => {
    expect(ready.hp).toEqual({ current: 7, max: 22 });
    expect(raiseAbility(ready, 'constitution').hp).toEqual({ current: 9, max: 24 });
  });
});

describe('progress from a save', () => {
  it('is rebuilt from the XP and the spent points', () => {
    const played = raiseAbility(raiseAbility(gainXp(hero, 450), 'constitution'), 'strength');
    const points = spentAbilityPoints(played.stats);
    expect(points).toEqual(spent({ strength: 1, constitution: 1 }));
    expect(restoreProgress(450, points)).toEqual({
      xp: played.xp,
      level: played.level,
      unspentPoints: 1,
      stats: played.stats,
      maxHp: played.hp.max,
    });
  });

  it('is refused when it cannot be', () => {
    expect(restoreProgress(99, spent({ strength: 1 }))).toBeNull();
    expect(restoreProgress(250, spent({ strength: 1, charisma: 2 }))).toBeNull();
    expect(restoreProgress(700, spent({ strength: -1 }))).toBeNull();
    const toCap = ABILITY_CAP - PLAYER_START_STATS.strength;
    expect(restoreProgress(700, spent({ strength: toCap }))).not.toBeNull();
    expect(restoreProgress(700, spent({ strength: toCap + 1 }))).toBeNull();
  });
});
