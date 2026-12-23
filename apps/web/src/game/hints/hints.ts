import {
  QUESTS,
  REST_COST,
  isCompanionFollowing,
  questStatus,
  type GameState,
} from '@tiny-realms/engine';
import { z } from 'zod';
import { texts } from '../../i18n/texts';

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
  readonly due: (moment: HintMoment) => boolean;
};

const hasActiveQuest = ({ rules }: HintMoment) =>
  Object.keys(QUESTS).some((id) => questStatus(rules, id) === 'active');

/** In the order they are shown when several are due. */
export const HINTS = {
  fight: {
    keys: ['1', '2', '3'],
    due: ({ rules }) => rules.combat !== null,
  },
  move: {
    keys: ['W', 'A', 'S', 'D'],
    due: () => true,
  },
  journal: {
    keys: ['J'],
    due: hasActiveQuest,
  },
  points: {
    keys: ['C'],
    due: ({ rules }) => rules.player.unspentPoints > 0,
  },
  rest: {
    keys: ['E'],
    due: ({ rules: { player } }) => player.hp.current * 2 <= player.hp.max,
  },
  companion: {
    keys: ['H', 'T'],
    due: ({ rules }) => isCompanionFollowing(rules),
  },
  map: {
    keys: ['M'],
    due: ({ regions }) => regions > 1,
  },
} as const satisfies Record<string, HintDefinition>;

export type HintId = keyof typeof HINTS;
export const HINT_IDS = Object.keys(HINTS) as readonly HintId[];

export function hintText(id: HintId): string {
  const words = texts().ui.hints;
  return id === 'rest' ? words.rest(REST_COST.inn) : words[id];
}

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
