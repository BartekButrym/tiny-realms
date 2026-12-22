import {
  QUESTS,
  currentObjective,
  objectiveTarget,
  questDefinition,
  questState,
  type GameState,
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

/** What to do next in a quest and where; nowhere once it is completed. */
export function nextStep(
  state: GameState,
  id: QuestId,
): { readonly text: string; readonly target: QuestTarget | null } {
  const texts = questTexts(id);
  const { status, progress } = questState(state, id);
  switch (status) {
    case 'locked':
    case 'available':
      return { text: texts.offer, target: texts.giver };
    case 'active': {
      const objective = currentObjective(questDefinition(QUESTS, id), progress);
      const step = objective && texts.objectives[objective.id];
      return step ?? { text: texts.started, target: null };
    }
    case 'ready_to_turn_in':
      return { text: texts.ready, target: texts.giver };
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

export type JournalEntry = {
  readonly id: QuestId;
  readonly title: string;
  readonly status: QuestStatus;
  readonly objectives: readonly JournalObjective[];
  readonly step: string;
  readonly target: QuestTarget | null;
  /** How it was done, or null while no approach has worked. */
  readonly approach: string | null;
};

export type Journal = {
  readonly active: readonly JournalEntry[];
  readonly available: readonly JournalEntry[];
  readonly completed: readonly JournalEntry[];
};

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
    step: text,
    target,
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
