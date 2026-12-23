import { resolveD20, type D20Result } from '../checks/checks';
import type { Combatant } from '../combat/combat';
import { resolveDamage, type DamageResult } from '../combat/damage';
import { rollD20, rollDice } from '../dice/dice';
import { COMPANION } from '../game/config';
import { createHitPoints, isDefeated, raiseMaxHitPoints } from '../hp/hp';
import type { Rng } from '../rng/rng';
import type { CompanionState } from './types';

/** Mira's id in a fight, in events and as the giver of a quest. */
export const COMPANION_ID = 'mira';
/** The quest after which the hero can ask her to come along. */
export const COMPANION_QUEST = 'lost_healer';

/** 14 HP, and 2 more for every level of the hero above the first (docs/EXPANSION.md, section 13). */
export function companionMaxHp(heroLevel: number): number {
  return COMPANION.baseHitPoints + COMPANION.hitPointsPerLevel * (heroLevel - 1);
}

export function createCompanion(heroLevel = 1): CompanionState {
  return {
    status: 'unmet',
    hp: createHitPoints(companionMaxHp(heroLevel)),
    healingAttempts: COMPANION.healingAttempts,
  };
}

/** She grows with the hero, wherever she is. */
export function companionAtLevel(companion: CompanionState, heroLevel: number): CompanionState {
  return { ...companion, hp: raiseMaxHitPoints(companion.hp, companionMaxHp(heroLevel)) };
}

/** Rested: all of her HP and healing attempts are back. */
export function restedCompanion(companion: CompanionState): CompanionState {
  return {
    ...companion,
    hp: createHitPoints(companion.hp.max),
    healingAttempts: COMPANION.healingAttempts,
  };
}

/** How she fights; fixed numbers, not the hero's formulas. */
export function companionCombatant({ hp }: CompanionState): Combatant {
  return {
    id: COMPANION_ID,
    hp,
    armorClass: COMPANION.armorClass,
    attackModifiers: [{ source: 'attack_bonus', value: COMPANION.attackBonus }],
    damageModifier: COMPANION.damageModifier,
  };
}

/** Whoever fell in a fight is up again after it, with a quarter of her HP, rounded up. */
export function revivedCompanion(companion: CompanionState): CompanionState {
  const { hp } = companion;
  if (!isDefeated(hp)) return companion;
  return {
    ...companion,
    hp: { ...hp, current: Math.ceil(hp.max / COMPANION.revivedHitPointsDivisor) },
  };
}

export type HealingResult = {
  readonly check: D20Result;
  /** The HP given back, or null when the check failed. */
  readonly roll: DamageResult | null;
};

/** One attempt to heal: d20 + 3 against DC 11, then d6 + 3, or 2d6 + 3 on a natural 20. */
export function rollHealing(rng: Rng): HealingResult {
  const { bonus, difficultyClass, modifier } = COMPANION.healing;
  const check = resolveD20(rollD20(rng), [{ source: 'healing', value: bonus }], difficultyClass);
  if (!check.success) return { check, roll: null };
  const dice = check.outcome === 'critical_success' ? 2 : 1;
  return { check, roll: resolveDamage(rollDice(dice, 'd6', rng), modifier) };
}

/** Whether she is in the party: only then she helps, fights and heals. */
export function isCompanionFollowing({
  companion,
}: {
  readonly companion: CompanionState;
}): boolean {
  return companion.status === 'following';
}
