import type { GameEvent, QuestId, QuestStatus } from '@tiny-realms/engine';
import { textFor, type Script } from '../../i18n/script';
import { texts } from '../../i18n/texts';
import type { RegionId } from '../world/regions';

/**
 * What Mira says on the way, outside conversations. All lines are written by hand and follow what has
 * already happened; they never decide anything.
 */

/** What she says next: the lines take turns, so she does not repeat herself right away. */
const pick = (lines: Script, turn: number): string => lines[turn % lines.length] ?? lines[0];

export type HealingEvent = Extract<GameEvent, { readonly type: 'companion_healing' }>;

/** Her answer to the healing the hero asked for; `turn` grows with every line she says. */
export function healingComment({ check, attemptsLeft }: HealingEvent, turn: number): string {
  const words = texts().companion;
  if (attemptsLeft === 0) return pick(check.success ? words.healedLast : words.notHealedLast, turn);
  if (check.outcome === 'critical_success') return pick(words.healedWell, turn);
  return pick(check.success ? words.healed : words.notHealed, turn);
}

/** On being in a region with the hero for the first time. */
export function regionComment(region: RegionId, isMineOpen = false): string {
  const { regions, greyridgeAtWork } = texts().companion;
  return region === 'greyridge' && isMineOpen ? greyridgeAtWork : regions[region];
}

/** When the hero drops below half of the HP; `canHeal`: she has attempts left. */
export function badlyHurtComment(canHeal: boolean, turn: number): string {
  const { badlyHurt, badlyHurtNoHerbs } = texts().companion;
  return pick(canHeal ? badlyHurt : badlyHurtNoHerbs, turn);
}

type QuestComments = Partial<Record<QuestStatus, string>> & {
  /** Instead of `ready_to_turn_in`, by the approach that worked. */
  readonly by?: Readonly<Record<string, string>>;
};

/** On the next step of a quest, or null when she leaves it to the others to say something. */
export function questComment(
  questId: QuestId,
  status: QuestStatus,
  approach: string | null,
): string | null {
  // Only the quests that can still be open once she has joined.
  const quests: Readonly<Record<QuestId, QuestComments>> = texts().companion.quests;
  const comments = quests[questId];
  if (!comments) return null;
  const how = status === 'ready_to_turn_in' ? textFor(comments.by ?? {}, approach) : undefined;
  return how ?? comments[status] ?? null;
}
