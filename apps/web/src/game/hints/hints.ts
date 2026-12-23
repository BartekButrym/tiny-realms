import {
  QUESTS,
  REST_COST,
  isCompanionFollowing,
  questStatus,
  type GameState,
} from '@tiny-realms/engine';
import { z } from 'zod';
import { coinsLabel } from '../text/labels';

/**
 * Short hints for somebody new to the game. Each appears once, at the moment it is first of use. Which
 * ones have been seen belongs to the player, not to an adventure, so it is kept beside the save.
 */
export type HintMoment = {
  /** The rules as the player sees them. */
  readonly rules: GameState;
  /** How many regions the hero has been to. */
  readonly regions: number;
};

type HintDefinition = {
  readonly keys: readonly string[];
  readonly text: string;
  readonly due: (moment: HintMoment) => boolean;
};

const hasActiveQuest = ({ rules }: HintMoment) =>
  Object.keys(QUESTS).some((id) => questStatus(rules, id) === 'active');

/** In the order they are shown when several are due. */
export const HINTS = {
  fight: {
    keys: ['1', '2', '3'],
    text: 'Pick the enemy to attack, or click it. Losing is not the end: you wake up where you last rested.',
    due: ({ rules }) => rules.combat !== null,
  },
  move: {
    keys: ['W', 'A', 'S', 'D'],
    text: 'Walk about, and hold Shift to run. Press ? to see all controls.',
    due: () => true,
  },
  journal: {
    keys: ['J'],
    text: 'The journal tells you what to do next, where, and in which ways it can be done.',
    due: hasActiveQuest,
  },
  points: {
    keys: ['C'],
    text: 'You have an ability point to spend. The character panel shows what each ability is good for.',
    due: ({ rules }) => rules.player.unspentPoints > 0,
  },
  rest: {
    keys: ['E'],
    text: `You are badly hurt. A rest at the campfire is free, a bed at the inn costs ${coinsLabel(REST_COST.inn)}.`,
    due: ({ rules: { player } }) => player.hp.current * 2 <= player.hp.max,
  },
  companion: {
    keys: ['H', 'T'],
    text: 'Mira can try to heal you, three times between rests, and you can talk to her on the way.',
    due: ({ rules }) => isCompanionFollowing(rules),
  },
  map: {
    keys: ['M'],
    text: 'The world map shows the places you have been to and where your quest leads.',
    due: ({ regions }) => regions > 1,
  },
} as const satisfies Record<string, HintDefinition>;

export type HintId = keyof typeof HINTS;
export const HINT_IDS = Object.keys(HINTS) as readonly HintId[];

/** The hint to show now, or null. In a fight that is only the one about fights. */
export function dueHint(moment: HintMoment, seen: readonly HintId[]): HintId | null {
  if (moment.rules.combat !== null) return seen.includes('fight') ? null : 'fight';
  return HINT_IDS.find((id) => !seen.includes(id) && HINTS[id].due(moment)) ?? null;
}

export const HINTS_KEY = 'tiny-realms.hints';
const SeenSchema = z.array(z.string());

export function loadSeenHints(storage: Pick<Storage, 'getItem'> | undefined): readonly HintId[] {
  try {
    const parsed = SeenSchema.safeParse(JSON.parse(storage?.getItem(HINTS_KEY) ?? '[]'));
    return parsed.success ? HINT_IDS.filter((id) => parsed.data.includes(id)) : [];
  } catch {
    // Unreadable JSON or storage blocked by the browser.
    return [];
  }
}

export function saveSeenHints(seen: readonly HintId[]): void {
  try {
    globalThis.localStorage?.setItem(HINTS_KEY, JSON.stringify(seen));
  } catch {
    // Storage full or blocked: the hints come back on the next visit.
  }
}
