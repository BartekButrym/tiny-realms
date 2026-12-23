import type { GameEvent, QuestId, QuestStatus } from '@tiny-realms/engine';
import type { RegionId } from '../world/regions';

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

export type HealingEvent = Extract<GameEvent, { readonly type: 'companion_healing' }>;

/** Her answer to the healing the hero asked for; `turn` grows with every line she says. */
export function healingComment({ check, attemptsLeft }: HealingEvent, turn: number): string {
  if (attemptsLeft === 0) return pick(check.success ? HEALED_LAST : NOT_HEALED_LAST, turn);
  if (check.outcome === 'critical_success') return pick(HEALED_WELL, turn);
  return pick(check.success ? HEALED : NOT_HEALED, turn);
}

const REGION_COMMENTS: Readonly<Record<RegionId, string>> = {
  forgotten_forest:
    'Smell that? Wild garlic. My grandmother said this forest only forgets the rude.',
  birchford: 'Everybody waves today! Usually they only wave when something hurts.',
  mirror_lake: 'On a still day you can see the mountains upside down in it. Mind the crabs.',
  gloomfen: 'Back here again. This time I stay on the path, and off the islands.',
  greyridge: 'Nothing grows up here but stubborn people. Listen: not one hammer.',
};
/** Once the miners are back at work. */
const GREYRIDGE_AT_WORK = 'Hear the hammers? I will have a lot of blue thumbs to look after.';

/** On being in a region with the hero for the first time. */
export function regionComment(region: RegionId, isMineOpen = false): string {
  return region === 'greyridge' && isMineOpen ? GREYRIDGE_AT_WORK : REGION_COMMENTS[region];
}

const BADLY_HURT = [
  'You are bleeding more than I like. Let me have a look at that.',
  'Stop for a moment! That wound will not close by itself.',
  'You have gone quite pale. Say the word, and I will get the bandages.',
] as const;
const BADLY_HURT_NO_HERBS = [
  'You can hardly stand, and my bag is empty. We need to rest.',
  'I have nothing left for that wound. Please, let us find a place to rest.',
] as const;

/** When the hero drops below half of the HP; `canHeal`: she has attempts left. */
export function badlyHurtComment(canHeal: boolean, turn: number): string {
  return pick(canHeal ? BADLY_HURT : BADLY_HURT_NO_HERBS, turn);
}

type QuestComments = Partial<Record<QuestStatus, string>> & {
  /** Instead of `ready_to_turn_in`, by the approach that worked. */
  readonly by?: Readonly<Record<string, string>>;
};

/** Only the quests that can still be open once she has joined. */
const QUEST_COMMENTS: Readonly<Record<QuestId, QuestComments>> = {
  lost_amulet: {
    active: 'An amulet in the old ruins? Goblins love anything that shines.',
    ready_to_turn_in: 'So that is the amulet. The ranger will be beside himself!',
    completed: 'Did you see that smile? That is why I do what I do.',
  },
  broken_bridge: {
    active: 'The bridge! I have patients on the other side I have not seen in weeks.',
    ready_to_turn_in: 'That should hold. Let us tell the elder, he has waited long enough.',
    completed: 'Over the river at last. After you!',
  },
  crab_trouble: {
    active: 'Crabs! They pinch, but a cold compress does wonders.',
    ready_to_turn_in: 'And not one finger lost. Let us tell the fisherman.',
    completed: 'He promised me a trout once. I think today is the day to ask.',
  },
  // The rest is said in the talks with her: it is her own quest.
  fen_lights: {
    ready_to_turn_in: 'It is so quiet here now. Let us talk for a moment, you and I.',
  },
  silent_mine: {
    active: 'A giant with one eye? I have never treated one of those.',
    ready_to_turn_in: 'It is over. Let us tell the blacksmith.',
    completed: 'Hammers again! I never thought I would miss that noise.',
    by: {
      treat_wound: 'All that rage, and it was only a splinter. A big one, I grant you.',
      collapse_shaft: 'My ears are still ringing. Next time, a warning, please!',
      fight_cyclops: 'It was hurt before we came. I wish we could have helped it.',
    },
  },
};

/** On the next step of a quest, or null when she leaves it to the others to say something. */
export function questComment(
  questId: QuestId,
  status: QuestStatus,
  approach: string | null,
): string | null {
  const comments = QUEST_COMMENTS[questId];
  if (!comments) return null;
  const how = status === 'ready_to_turn_in' && approach !== null ? comments.by?.[approach] : null;
  return how ?? comments[status] ?? null;
}
