import type { HitPoints } from '../hp/hp';

/**
 * unmet (`lost_healer` is not completed) → available (the hero can ask her) → following, and then
 * back and forth between following and waiting at the inn.
 */
export type CompanionStatus = 'unmet' | 'available' | 'following' | 'waiting';

export type CompanionState = {
  readonly status: CompanionStatus;
  readonly hp: HitPoints;
  /** How many times she can still try to heal the hero before the next rest. */
  readonly healingAttempts: number;
};
