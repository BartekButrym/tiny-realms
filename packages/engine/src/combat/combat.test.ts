import { describe, expect, it } from 'vitest';
import { rngForRolls, type ScriptedRoll } from '../rng/rng';
import type { Stats } from '../stats/stats';
import {
  FLEE_DIFFICULTY_CLASS,
  performAttack,
  resolveAttack,
  resolveCombatTurn,
  type CombatStep,
  type Combatant,
} from './combat';
import { resolveDamage } from './damage';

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
  attackModifiers: [{ source: 'attack_bonus', value: 3 }],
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

describe('resolveCombatTurn, one against one', () => {
  const turn = (
    command: 'attack' | 'flee',
    rolls: readonly ScriptedRoll[],
    [heroNow, goblinNow] = [hero, goblin],
  ) =>
    resolveCombatTurn(
      { party: [heroNow], enemies: [goblinNow], turn: 'player' },
      stats,
      command === 'attack' ? { type: 'attack', targetId: 'goblin' } : { type: 'flee' },
      rngForRolls(rolls),
    );

  it('ends in victory without a counterattack when the hit drops the enemy', () => {
    const weak = { ...goblin, hp: { current: 3, max: 9 } };
    const { outcome, fight, steps } = turn('attack', [d20(12), d6(1)], [hero, weak]);
    expect(outcome).toBe('victory');
    expect(fight.enemies[0]?.hp.current).toBe(0);
    expect(fight.party[0]).toBe(hero);
    expect(steps).toHaveLength(1);
  });

  it('lets a surviving enemy strike back', () => {
    const { outcome, fight, steps, roundOver } = turn('attack', [d20(5), d20(9), d6(4)]);
    expect(outcome).toBe('ongoing');
    expect(roundOver).toBe(true);
    expect(steps.map((step) => step.type)).toEqual(['attack', 'attack']);
    expect(fight.enemies[0]?.hp.current).toBe(9);
    // Goblin: 9 + 3 = 12 vs hero AC 12 hits for d6 4.
    expect(fight.party[0]?.hp.current).toBe(16);
  });

  it('ends in defeat when the counterattack drops the hero', () => {
    const dying = { ...hero, hp: { current: 2, max: 20 } };
    const { outcome, fight } = turn('attack', [d20(3), d20(18), d6(2)], [dying, goblin]);
    expect(outcome).toBe('defeat');
    expect(fight.party[0]?.hp.current).toBe(0);
  });

  it('escapes on a successful Dexterity check without being attacked', () => {
    const { outcome, steps } = turn('flee', [d20(FLEE_DIFFICULTY_CLASS - stats.dexterity)]);
    expect(outcome).toBe('fled');
    expect(steps).toEqual([
      { type: 'flee', check: expect.objectContaining({ ability: 'dexterity', total: 10 }) },
    ]);
  });

  it('takes a hit after a failed escape', () => {
    const { outcome, fight } = turn('flee', [d20(7), d20(20), d6(6), d6(6)]);
    expect(outcome).toBe('ongoing');
    expect(fight.party[0]?.hp.current).toBe(8);
  });

  it('refuses to fight with somebody already defeated', () => {
    const dead = { ...goblin, hp: { current: 0, max: 9 } };
    expect(() => turn('attack', [], [hero, dead])).toThrow();
    expect(() => turn('attack', [], [{ ...hero, hp: dead.hp }, goblin])).toThrow();
  });
});

describe('resolveCombatTurn with lists on both sides', () => {
  const mira: Combatant = { ...hero, id: 'mira', hp: { current: 5, max: 14 }, armorClass: 11 };
  const [first, second] = [
    { ...goblin, id: 'first' },
    { ...goblin, id: 'second' },
  ];
  const attack = (targetId: string) => ({ type: 'attack', targetId }) as const;
  const attackers = (steps: readonly CombatStep[]) =>
    steps.flatMap((step) => (step.type === 'attack' ? [step.attack.attackerId] : []));

  it('hurts only the picked target, then every enemy attacks in order', () => {
    const { fight, steps, outcome } = resolveCombatTurn(
      { party: [hero], enemies: [first, second], turn: 'player' },
      stats,
      attack('second'),
      rngForRolls([d20(12), d6(2), d20(2), d20(15), d6(3)]),
    );
    expect(attackers(steps)).toEqual(['player', 'first', 'second']);
    expect(fight.enemies.map(({ hp }) => hp.current)).toEqual([9, 5]);
    expect(fight.party[0]?.hp.current).toBe(17);
    expect(outcome).toBe('ongoing');
  });

  it('is won only when all enemies are down', () => {
    const nearly = { ...first, hp: { current: 1, max: 9 } };
    const one = resolveCombatTurn(
      { party: [hero], enemies: [nearly, second], turn: 'player' },
      stats,
      attack('first'),
      rngForRolls([d20(12), d6(1), d20(2)]),
    );
    expect(one.outcome).toBe('ongoing');
    // The fallen one neither strikes nor can be struck.
    expect(attackers(one.steps)).toEqual(['player', 'second']);
    expect(() => resolveCombatTurn(one.fight, stats, attack('first'), rngForRolls([]))).toThrow();
    const all = resolveCombatTurn(
      one.fight,
      stats,
      attack('second'),
      rngForRolls([d20(20), d6(6), d6(6)]),
    );
    expect(all.outcome).toBe('victory');
  });

  it('stops the moment the hero falls', () => {
    const dying = { ...hero, hp: { current: 1, max: 20 } };
    const { outcome, steps } = resolveCombatTurn(
      { party: [dying, mira], enemies: [first, second], turn: 'mira' },
      stats,
      attack('first'),
      // Mira misses; the first enemy picks the hero (1 of 2) and hits.
      rngForRolls([d20(2), { sides: 2, value: 1 }, d20(15), d6(1)]),
    );
    expect(outcome).toBe('defeat');
    expect(attackers(steps)).toEqual(['mira', 'first']);
  });

  it('gives everybody in the party a turn before the enemies, who pick at random', () => {
    const start = { party: [hero, mira], enemies: [first, second], turn: 'player' };
    const heroTurn = resolveCombatTurn(start, stats, attack('first'), rngForRolls([d20(2)]));
    expect(heroTurn).toMatchObject({ outcome: 'ongoing', roundOver: false });
    expect(heroTurn.fight.turn).toBe('mira');
    const round = resolveCombatTurn(
      heroTurn.fight,
      stats,
      attack('first'),
      rngForRolls([
        d20(2),
        { sides: 2, value: 2 },
        d20(15),
        d6(5),
        // Mira is down by now, so there is nobody left to choose from.
        d20(15),
        d6(5),
      ]),
    );
    expect(round.roundOver).toBe(true);
    expect(round.fight.turn).toBe('player');
    expect(round.fight.party.map(({ hp }) => hp.current)).toEqual([15, 0]);
    const next = resolveCombatTurn(
      round.fight,
      stats,
      attack('first'),
      rngForRolls([d20(2), d20(2), d20(2)]),
    );
    // Whoever is down has no turn.
    expect(next).toMatchObject({ roundOver: true, fight: { turn: 'player' } });
  });
});
