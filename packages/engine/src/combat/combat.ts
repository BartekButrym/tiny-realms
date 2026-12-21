import {
  resolveAbilityCheck,
  resolveD20,
  type AbilityCheckResult,
  type D20Result,
} from '../checks/checks';
import { rollD20, rollDice } from '../dice/dice';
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

export type CombatAction = 'attack' | 'flee';

/** `ongoing`: the player acts next; the other values end the fight. */
export type CombatOutcome = 'ongoing' | 'victory' | 'defeat' | 'fled';

/** One step of a combat round, in the order it happened. */
export type CombatStep =
  | { readonly type: 'attack'; readonly attack: AttackResult }
  | { readonly type: 'flee'; readonly check: AbilityCheckResult };

export type CombatRoundResult = {
  readonly player: Combatant;
  readonly enemy: Combatant;
  readonly outcome: CombatOutcome;
  readonly steps: readonly CombatStep[];
};

/**
 * One turn-based round (GDD 4.3). The player acts first:
 * - `attack`: d20 + attack modifiers vs enemy AC, then d6 + damage modifier on a hit;
 * - `flee`: Dexterity check vs DC 10; success ends the fight.
 * If the enemy survives and the player is still in the fight, the enemy attacks back.
 * The fight ends in victory (enemy at 0 HP), defeat (player at 0 HP) or a successful escape.
 */
export function resolveCombatRound(
  player: Combatant,
  enemy: Combatant,
  playerStats: Stats,
  action: CombatAction,
  rng: Rng,
): CombatRoundResult {
  if (isDefeated(player.hp) || isDefeated(enemy.hp)) {
    throw new Error('Cannot fight a round when a combatant is already defeated');
  }
  const steps: CombatStep[] = [];
  let currentEnemy = enemy;

  if (action === 'attack') {
    const attack = performAttack(player, enemy, rng);
    steps.push({ type: 'attack', attack });
    currentEnemy = { ...enemy, hp: attack.targetHp };
    if (isDefeated(currentEnemy.hp)) {
      return { player, enemy: currentEnemy, outcome: 'victory', steps };
    }
  } else {
    const check = resolveAbilityCheck(
      rollD20(rng),
      playerStats,
      'dexterity',
      FLEE_DIFFICULTY_CLASS,
    );
    steps.push({ type: 'flee', check });
    if (check.success) return { player, enemy, outcome: 'fled', steps };
  }

  const counter = performAttack(currentEnemy, player, rng);
  steps.push({ type: 'attack', attack: counter });
  const currentPlayer = { ...player, hp: counter.targetHp };
  return {
    player: currentPlayer,
    enemy: currentEnemy,
    outcome: isDefeated(currentPlayer.hp) ? 'defeat' : 'ongoing',
    steps,
  };
}

/** Builds the player's combat profile: attack and damage use Strength. */
export function playerAttackModifiers(stats: Stats): Modifier[] {
  return [abilityModifier(stats, 'strength')];
}
