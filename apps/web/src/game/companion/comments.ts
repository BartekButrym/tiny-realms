import type { GameEvent } from '@tiny-realms/engine';

/**
 * What Mira says on the way, outside conversations. All lines are written by hand and follow what has
 * already happened; they never decide anything.
 */

/** What she says next: the lines take turns, so she does not repeat herself right away. */
function pick(lines: readonly string[], turn: number): string {
  const line = lines[turn % lines.length];
  if (line === undefined) throw new Error('Mira has nothing to say');
  return line;
}

const HEALED_WELL = [
  'Ha! I could not have done that better at home!',
  'Look at that. Not even a scar!',
  'Perfect! I should write down what I just did.',
] as const;
const HEALED = [
  'There. Try not to get hit in the same place again.',
  'Hold still… done. How does that feel?',
  'A bit of yarrow, a clean bandage. Good as new.',
] as const;
const NOT_HEALED = [
  'Hm. That was not the yarrow. Sorry!',
  'It will not stop bleeding. Let me try again in a moment.',
  'Oh dear. This bandage has seen better days.',
] as const;
const HEALED_LAST = [
  'There, that worked. But those were my last herbs. We need a rest.',
  'Done, and my bag is empty. Let us rest before the next fight.',
] as const;
const NOT_HEALED_LAST = [
  'That was the last of my herbs, and it did not take. We have to rest.',
  'Nothing. And my bag is empty now. Please, let us rest.',
] as const;

type Healing = Extract<GameEvent, { readonly type: 'companion_healing' }>;

/** Her answer to the healing the hero asked for; `turn` grows with every line she says. */
export function healingComment({ check, attemptsLeft }: Healing, turn: number): string {
  if (attemptsLeft === 0) return pick(check.success ? HEALED_LAST : NOT_HEALED_LAST, turn);
  if (check.outcome === 'critical_success') return pick(HEALED_WELL, turn);
  return pick(check.success ? HEALED : NOT_HEALED, turn);
}
