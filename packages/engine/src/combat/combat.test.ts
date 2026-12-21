import { describe, expect, it } from 'vitest';
import { rngForRolls, type ScriptedRoll } from '../rng/rng';
import type { Stats } from '../stats/stats';
import {
  FLEE_DIFFICULTY_CLASS,
  performAttack,
  resolveAttack,
  resolveCombatRound,
  resolveDamage,
  type Combatant,
} from './combat';

const stats: Stats = { strength: 2, dexterity: 2, charisma: 1, constitution: 2 };

const hero: Combatant = {
  id: 'player',
  hp: { current: 20, max: 20 },
  armorClass: 12,
  attackModifiers: [{ source: 'strength', value: 2 }],
  damageModifier: 2,
};

const goblin: Combatant = {
  id: 'goblin',
  hp: { current: 9, max: 9 },
  armorClass: 12,
  attackModifiers: [{ source: 'goblin_attack', value: 3 }],
  damageModifier: 0,
};

const d20 = (value: number): ScriptedRoll => ({ sides: 20, value });
const d6 = (value: number): ScriptedRoll => ({ sides: 6, value });

describe('resolveDamage', () => {
  it('adds the modifier to the dice', () => {
    expect(resolveDamage([4], 2)).toEqual({ rolls: [4], modifier: 2, total: 6 });
    expect(resolveDamage([3, 5], 2).total).toBe(10);
  });

  it('deals at least 1 damage', () => {
    expect(resolveDamage([1], -3).total).toBe(1);
  });

  it('rejects values a d6 cannot show', () => {
    expect(() => resolveDamage([7], 0)).toThrow(RangeError);
  });
});

describe('resolveAttack', () => {
  it('hits when d20 + Strength reaches the AC and deals d6 + modifier', () => {
    const attack = resolveAttack(hero, goblin, 10, [4]);
    expect(attack.roll).toMatchObject({ natural: 10, total: 12, target: 12 });
    expect(attack.outcome).toBe('hit');
    expect(attack.damage).toEqual({ rolls: [4], modifier: 2, total: 6 });
    expect(attack.targetHp).toEqual({ current: 3, max: 9 });
  });

  it('misses below the AC and deals no damage', () => {
    const attack = resolveAttack(hero, goblin, 9, []);
    expect(attack.outcome).toBe('miss');
    expect(attack.damage).toBeNull();
    expect(attack.targetHp).toBe(goblin.hp);
  });

  it('doubles the damage dice on a natural 20, even against a huge AC', () => {
    const attack = resolveAttack(hero, { ...goblin, armorClass: 30 }, 20, [3, 5]);
    expect(attack.outcome).toBe('critical_hit');
    expect(attack.damage?.total).toBe(10);
    expect(attack.targetHp.current).toBe(0);
  });

  it('always misses on a natural 1', () => {
    const attack = resolveAttack(hero, { ...goblin, armorClass: 1 }, 1, []);
    expect(attack.outcome).toBe('critical_miss');
    expect(attack.damage).toBeNull();
  });

  it('requires exactly the damage dice the outcome needs', () => {
    expect(() => resolveAttack(hero, goblin, 10, [])).toThrow(RangeError);
    expect(() => resolveAttack(hero, goblin, 20, [3])).toThrow(RangeError);
    expect(() => resolveAttack(hero, goblin, 5, [3])).toThrow(RangeError);
  });
});

describe('performAttack', () => {
  it('rolls damage only after a hit', () => {
    expect(performAttack(hero, goblin, rngForRolls([d20(15), d6(6)])).damage?.total).toBe(8);
    // A miss consumes a single value; the scripted RNG would throw on a second one.
    expect(performAttack(hero, goblin, rngForRolls([d20(2)])).outcome).toBe('miss');
  });
});

describe('resolveCombatRound', () => {
  it('ends in victory without a counterattack when the hit drops the enemy', () => {
    const weak = { ...goblin, hp: { current: 3, max: 9 } };
    const round = resolveCombatRound(hero, weak, stats, 'attack', rngForRolls([d20(12), d6(1)]));
    expect(round.outcome).toBe('victory');
    expect(round.enemy.hp.current).toBe(0);
    expect(round.player).toBe(hero);
    expect(round.steps).toHaveLength(1);
  });

  it('lets a surviving enemy strike back', () => {
    const rng = rngForRolls([d20(5), d20(9), d6(4)]);
    const round = resolveCombatRound(hero, goblin, stats, 'attack', rng);
    expect(round.outcome).toBe('ongoing');
    expect(round.steps.map((step) => step.type)).toEqual(['attack', 'attack']);
    expect(round.enemy.hp.current).toBe(9);
    // Goblin: 9 + 3 = 12 vs hero AC 12 hits for d6 4.
    expect(round.player.hp.current).toBe(16);
  });

  it('ends in defeat when the counterattack drops the player', () => {
    const dying = { ...hero, hp: { current: 2, max: 20 } };
    const rng = rngForRolls([d20(3), d20(18), d6(2)]);
    const round = resolveCombatRound(dying, goblin, stats, 'attack', rng);
    expect(round.outcome).toBe('defeat');
    expect(round.player.hp.current).toBe(0);
  });

  it('escapes on a successful Dexterity check without being attacked', () => {
    const rng = rngForRolls([d20(FLEE_DIFFICULTY_CLASS - stats.dexterity)]);
    const round = resolveCombatRound(hero, goblin, stats, 'flee', rng);
    expect(round.outcome).toBe('fled');
    expect(round.steps).toEqual([
      { type: 'flee', check: expect.objectContaining({ ability: 'dexterity', total: 10 }) },
    ]);
  });

  it('takes a hit after a failed escape', () => {
    const rng = rngForRolls([d20(7), d20(20), d6(6), d6(6)]);
    const round = resolveCombatRound(hero, goblin, stats, 'flee', rng);
    expect(round.outcome).toBe('ongoing');
    expect(round.player.hp.current).toBe(8);
  });

  it('refuses to fight with a defeated combatant', () => {
    const dead = { ...goblin, hp: { current: 0, max: 9 } };
    expect(() => resolveCombatRound(hero, dead, stats, 'attack', rngForRolls([]))).toThrow();
  });
});
