import {
  resolveAbilityCheck,
  resolveD20,
  type AbilityCheckResult,
  type D20Result,
} from '../checks/checks';
import { rollD20, rollDice, rollDie } from '../dice/dice';
import { applyDamage, isDefeated, type HitPoints } from '../hp/hp';
import type { Rng } from '../rng/rng';
import { abilityModifier, type Modifier, type Stats } from '../stats/stats';

/** Everything combat needs to know about one side of a fight. */
export type Combatant = {
  readonly id: string;
  readonly hp: HitPoints;
  readonly armorClass: number;
  /** Added to the d20 attack roll (e.g. Strength). */
  readonly attackModifiers: readonly Modifier[];
  /** Added to the d6 damage roll. */
  readonly damageModifier: number;
};

/** Attack roll outcome: critical hits double the damage dice, critical misses always miss. */
export type AttackOutcome = 'critical_hit' | 'hit' | 'miss' | 'critical_miss';

export type DamageResult = {
  /** Every d6 rolled: one, or two on a critical hit. */
  readonly rolls: readonly number[];
  readonly modifier: number;
  /** Sum of the dice plus the modifier, at least 1. */
  readonly total: number;
};

export type AttackResult = {
  readonly attackerId: string;
  readonly targetId: string;
  readonly roll: D20Result;
  readonly outcome: AttackOutcome;
  readonly damage: DamageResult | null;
  /** Target HP after the attack. */
  readonly targetHp: HitPoints;
};

/** Dice rolled for damage: one d6, or two on a critical hit. */
export function damageDiceCount(outcome: AttackOutcome): number {
  if (outcome === 'critical_hit') return 2;
  return outcome === 'hit' ? 1 : 0;
}

/** Pure damage resolution: dice plus modifier, never less than 1 on a hit. */
export function resolveDamage(rolls: readonly number[], modifier: number): DamageResult {
  for (const roll of rolls) {
    if (!Number.isInteger(roll) || roll < 1 || roll > 6) {
      throw new RangeError(`A d6 roll must be 1–6, got ${roll}`);
    }
  }
  const dice = rolls.reduce((sum, roll) => sum + roll, 0);
  return { rolls: [...rolls], modifier, total: Math.max(1, dice + modifier) };
}

function attackOutcome(roll: D20Result): AttackOutcome {
  switch (roll.outcome) {
    case 'critical_success':
      return 'critical_hit';
    case 'success':
      return 'hit';
    case 'failure':
      return 'miss';
    case 'critical_failure':
      return 'critical_miss';
  }
}

/**
 * Pure attack resolution from already rolled dice: `natural + attack modifiers >= target AC`
 * hits. `damageRolls` must hold exactly as many d6 as the outcome needs (see `damageDiceCount`).
 */
export function resolveAttack(
  attacker: Combatant,
  target: Combatant,
  natural: number,
  damageRolls: readonly number[],
): AttackResult {
  const roll = resolveD20(natural, attacker.attackModifiers, target.armorClass);
  const outcome = attackOutcome(roll);
  const expected = damageDiceCount(outcome);
  if (damageRolls.length !== expected) {
    throw new RangeError(`A ${outcome} needs ${expected} damage dice, got ${damageRolls.length}`);
  }
  const damage = expected > 0 ? resolveDamage(damageRolls, attacker.damageModifier) : null;
  return {
    attackerId: attacker.id,
    targetId: target.id,
    roll,
    outcome,
    damage,
    targetHp: damage ? applyDamage(target.hp, damage.total) : target.hp,
  };
}

/** Rolls the d20, then the damage dice if the attack hits, and resolves the attack. */
export function performAttack(attacker: Combatant, target: Combatant, rng: Rng): AttackResult {
  const natural = rollD20(rng);
  const outcome = attackOutcome(resolveD20(natural, attacker.attackModifiers, target.armorClass));
  return resolveAttack(attacker, target, natural, rollDice(damageDiceCount(outcome), 'd6', rng));
}

/** DC of the Dexterity check to run away from a fight. */
export const FLEE_DIFFICULTY_CLASS = 10;

/** What the member of the party whose turn it is does. Only the hero can call a retreat. */
export type CombatCommand =
  { readonly type: 'attack'; readonly targetId: string } | { readonly type: 'flee' };

/** `ongoing`: somebody of the party acts next; the other values end the fight. */
export type CombatOutcome = 'ongoing' | 'victory' | 'defeat' | 'fled';

/** One step of a fight, in the order it happened. */
export type CombatStep =
  | { readonly type: 'attack'; readonly attack: AttackResult }
  | { readonly type: 'flee'; readonly check: AbilityCheckResult };

/**
 * Both sides of a fight, each in the order they act (docs/EXPANSION.md, section 11). The hero is the
 * first of the party. Those at 0 HP stay in the lists and are passed over.
 */
export type Fight = {
  readonly party: readonly Combatant[];
  readonly enemies: readonly Combatant[];
  /** The member of the party who acts now. */
  readonly turn: string;
};

export type CombatTurnResult = {
  readonly fight: Fight;
  /** The enemies have acted too, so the next turn opens a new round. */
  readonly roundOver: boolean;
  readonly outcome: CombatOutcome;
  readonly steps: readonly CombatStep[];
};

const isStanding = ({ hp }: Combatant) => !isDefeated(hp);

const hurt = (side: readonly Combatant[], { targetId, targetHp }: AttackResult): Combatant[] =>
  side.map((one) => (one.id === targetId ? { ...one, hp: targetHp } : one));

/**
 * Who an enemy strikes: a random one of those standing. With only one of them there is nothing to
 * choose, so no random number is used.
 */
function pickTarget(party: readonly Combatant[], rng: Rng): Combatant {
  const standing = party.filter(isStanding);
  const target = standing[standing.length > 1 ? rollDie(standing.length, rng) - 1 : 0];
  if (!target) throw new Error('Nobody of the party is standing');
  return target;
}

/**
 * One turn of a member of the party (GDD 4.3):
 * - `attack`: d20 + attack modifiers vs the target's AC, then d6 + damage modifier on a hit;
 * - `flee`: the hero's Dexterity check vs DC 10; success ends the fight.
 * After the last of the party every standing enemy attacks, and a new round begins. The fight ends
 * in victory (all enemies at 0 HP), defeat (the hero at 0 HP) or a successful escape.
 */
export function resolveCombatTurn(
  fight: Fight,
  heroStats: Stats,
  command: CombatCommand,
  rng: Rng,
): CombatTurnResult {
  const [hero] = fight.party;
  const actorIndex = fight.party.findIndex(({ id }) => id === fight.turn);
  const actor = fight.party[actorIndex];
  if (!hero || !actor || !isStanding(hero) || !isStanding(actor)) {
    throw new Error(`It cannot be the turn of "${fight.turn}"`);
  }
  if (!fight.enemies.some(isStanding)) throw new Error('A fight needs an enemy that is standing');

  const steps: CombatStep[] = [];
  let { party, enemies } = fight;
  const after = (outcome: CombatOutcome, turn: string, roundOver: boolean): CombatTurnResult => ({
    fight: { party, enemies, turn },
    roundOver,
    outcome,
    steps,
  });

  if (command.type === 'attack') {
    const target = enemies.find(({ id }) => id === command.targetId);
    if (!target || !isStanding(target)) throw new Error(`Cannot attack "${command.targetId}"`);
    const attack = performAttack(actor, target, rng);
    steps.push({ type: 'attack', attack });
    enemies = hurt(enemies, attack);
    if (!enemies.some(isStanding)) return after('victory', actor.id, false);
  } else {
    const check = resolveAbilityCheck(rollD20(rng), heroStats, 'dexterity', FLEE_DIFFICULTY_CLASS);
    steps.push({ type: 'flee', check });
    if (check.success) return after('fled', actor.id, false);
  }

  const next = party.slice(actorIndex + 1).find(isStanding);
  if (next) return after('ongoing', next.id, false);

  for (const enemy of enemies.filter(isStanding)) {
    const attack = performAttack(enemy, pickTarget(party, rng), rng);
    steps.push({ type: 'attack', attack });
    party = hurt(party, attack);
    // The fight is lost with the hero, whoever else still stands.
    if (attack.targetId === hero.id && isDefeated(attack.targetHp)) {
      return after('defeat', hero.id, true);
    }
  }
  return after('ongoing', hero.id, true);
}

/** Builds the player's combat profile: attack and damage use Strength. */
export function playerAttackModifiers(stats: Stats): Modifier[] {
  return [abilityModifier(stats, 'strength')];
}
