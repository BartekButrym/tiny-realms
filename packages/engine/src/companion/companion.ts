import { COMPANION } from '../game/config';
import { createHitPoints, raiseMaxHitPoints } from '../hp/hp';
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

/** Whether she is in the party: only then she helps, fights and heals. */
export function isCompanionFollowing({
  companion,
}: {
  readonly companion: CompanionState;
}): boolean {
  return companion.status === 'following';
}
