import {
  COMPANION_ID,
  QUESTS,
  actionRejection,
  countItem,
  currentObjective,
  isCompanionFollowing,
  objectiveTarget,
  questDefinition,
  questState,
  type ApproachCost,
  type GameState,
  type QuestApproach,
  type QuestId,
  type QuestStatus,
} from '@tiny-realms/engine';
import { questTexts, type QuestTarget } from './questTexts';

/**
 * What the HUD, the journal and the world map show of the quests. Pure: it only reads the engine
 * state, and the player's choice of the tracked quest never reaches the rules.
 */

const isAccepted = (status: QuestStatus) => status === 'active' || status === 'ready_to_turn_in';

/** Quests the player can follow: heard of and not finished yet. */
export function isTrackable(state: GameState, id: QuestId): boolean {
  const { known, status } = questState(state, id);
  return known && status !== 'locked' && status !== 'completed';
}

const costOf = (approach: QuestApproach): ApproachCost =>
  approach.type === 'combat' ? {} : (approach.cost ?? {});

/** The way the hero has gathered everything for and only has to go, if any. */
function readyWay(state: GameState, id: QuestId) {
  const { ways = {} } = questTexts(id);
  const { closed } = questState(state, id);
  for (const approach of questDefinition(QUESTS, id).approaches) {
    const ready = ways[approach.id]?.ready;
    if (!ready || closed.includes(approach.id)) continue;
    const { items = [], coins = 0 } = costOf(approach);
    const { inventory, coins: purse } = state.player;
    const held = items.every(({ itemId, quantity }) => countItem(inventory, itemId) >= quantity);
    if (held && purse >= coins) return ready;
  }
  return null;
}

/** The giver of the quest is the companion, and with the hero wherever they go. */
const isGiverBeside = (state: GameState, id: QuestId) =>
  questDefinition(QUESTS, id).giver === COMPANION_ID && isCompanionFollowing(state);

/** What to do next in a quest and where; nowhere once it is completed. */
export function nextStep(
  state: GameState,
  id: QuestId,
): { readonly text: string; readonly target: QuestTarget | null } {
  const texts = questTexts(id);
  const { status, progress, approach } = questState(state, id);
  const beside = isGiverBeside(state, id);
  const giver = beside ? null : texts.giver;
  switch (status) {
    case 'locked':
    case 'available':
      return { text: (beside ? texts.offerBeside : null) ?? texts.offer, target: giver };
    case 'active': {
      const ready = approach === null ? readyWay(state, id) : null;
      if (ready) return ready;
      const objective = currentObjective(questDefinition(QUESTS, id), progress);
      const step = objective && texts.objectives[objective.id];
      return step ?? { text: texts.started, target: null };
    }
    case 'ready_to_turn_in':
      return { text: texts.ready, target: giver };
    case 'completed':
      return { text: texts.completed, target: null };
  }
}

export type JournalObjective = {
  readonly id: string;
  readonly text: string;
  readonly done: boolean;
  /** "1/3", or null for an objective that is simply done or not. */
  readonly count: string | null;
};

/** A way to do a quest that is still to be done. */
export type JournalWay = {
  readonly id: string;
  readonly text: string;
  /** It was tried, and failed for good. */
  readonly failed: boolean;
  /** "1/3" of the items or the coins it takes, or null when it takes none. */
  readonly count: string | null;
};

export type JournalEntry = {
  readonly id: QuestId;
  readonly title: string;
  readonly status: QuestStatus;
  readonly objectives: readonly JournalObjective[];
  /** Only while the quest is active and none of them has worked. */
  readonly ways: readonly JournalWay[];
  readonly step: string;
  readonly target: QuestTarget | null;
  /** The hero's level its fights are meant for, until it is completed; null when any will do. */
  readonly recommendedLevel: number | null;
  /** How it was done, or null while no approach has worked. */
  readonly approach: string | null;
};

export type Journal = {
  readonly active: readonly JournalEntry[];
  readonly available: readonly JournalEntry[];
  readonly completed: readonly JournalEntry[];
};

function wayCount(state: GameState, { items = [], coins }: ApproachCost): string | null {
  const [item] = items;
  const { inventory, coins: purse } = state.player;
  if (item) {
    return `${Math.min(countItem(inventory, item.itemId), item.quantity)}/${item.quantity}`;
  }
  return coins === undefined ? null : `${Math.min(purse, coins)}/${coins}`;
}

/** It was tried and failed for good, or whoever it takes will not have the hero near any more. */
function hasFailed(state: GameState, questId: QuestId, way: QuestApproach): boolean {
  if (questState(state, questId).closed.includes(way.id)) return true;
  if (way.type === 'combat') return false;
  const attempt = { type: 'attempt_approach', questId, approachId: way.id } as const;
  return (
    way.requires.some(({ type }) => type === 'enemy_not_hostile') &&
    // Also while she is not there to ask: it is too late either way.
    actionRejection(withCompanion(state), attempt) === 'enemy_hostile'
  );
}

const withCompanion = (state: GameState): GameState => ({
  ...state,
  companion: { ...state.companion, status: 'following' },
});

/** What takes the companion is no use to a hero who has not met her. */
const isKnownWay = ({ companion }: GameState, way: QuestApproach) =>
  companion.status !== 'unmet' ||
  way.type === 'combat' ||
  !way.requires.some(({ type }) => type === 'companion_follows');

function journalWays(state: GameState, id: QuestId): readonly JournalWay[] {
  const { status, approach } = questState(state, id);
  if (status !== 'active' || approach !== null) return [];
  const { ways = {} } = questTexts(id);
  return questDefinition(QUESTS, id).approaches.flatMap((way) => {
    const text = ways[way.id]?.text;
    if (text === undefined || !isKnownWay(state, way)) return [];
    const failed = hasFailed(state, id, way);
    return [{ id: way.id, text, failed, count: failed ? null : wayCount(state, costOf(way)) }];
  });
}

function journalEntry(state: GameState, id: QuestId): JournalEntry {
  const texts = questTexts(id);
  const { status, progress, approach } = questState(state, id);
  const { text, target } = nextStep(state, id);
  return {
    id,
    title: texts.title,
    status,
    objectives: questDefinition(QUESTS, id).objectives.map((objective) => {
      const required = objectiveTarget(objective);
      const current = progress[objective.id] ?? 0;
      return {
        id: objective.id,
        text: texts.objectives[objective.id]?.text ?? objective.id,
        done: current >= required,
        count: required > 1 ? `${current}/${required}` : null,
      };
    }),
    ways: journalWays(state, id),
    step: text,
    target,
    recommendedLevel: status === 'completed' ? null : (texts.recommendedLevel ?? null),
    approach: approach === null ? null : (texts.approaches[approach] ?? null),
  };
}

/** The quests the hero has heard of, in the order of the engine's list. */
export function journal(state: GameState): Journal {
  const entries = Object.keys(QUESTS)
    .filter((id) => questState(state, id).known)
    .map((id) => journalEntry(state, id));
  return {
    active: entries.filter(({ status }) => isAccepted(status)),
    available: entries.filter(({ status }) => status === 'available'),
    completed: entries.filter(({ status }) => status === 'completed'),
  };
}

/** The quests the number keys of the journal pick, in the order it shows them. */
export function trackableQuests(state: GameState): readonly QuestId[] {
  const { active, available } = journal(state);
  return [...active, ...available].map(({ id }) => id);
}

/**
 * The quest to follow after a quest has changed: the same one while it is under way, otherwise
 * another accepted one. With none, the last one stays, so the HUD can say that it is done.
 */
export function nextTracked(state: GameState, tracked: QuestId | null): QuestId | null {
  if (tracked !== null && isAccepted(questState(state, tracked).status)) return tracked;
  const { active, available, completed } = journal(state);
  return active[0]?.id ?? tracked ?? available[0]?.id ?? completed[0]?.id ?? null;
}
