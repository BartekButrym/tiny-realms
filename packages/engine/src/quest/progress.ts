import { countItem, type Inventory } from '../inventory/inventory';
import type {
  CheckApproach,
  CostApproach,
  QuestCatalog,
  QuestDefinition,
  QuestEvent,
  QuestId,
  QuestLog,
  QuestObjective,
  QuestPickup,
  QuestState,
  QuestStatus,
} from './types';

/** What the quests need to know: what the hero carries, and what has just happened. */
export type QuestFacts = {
  readonly inventory: Inventory;
  readonly talkedTo: readonly string[];
  readonly reached: readonly string[];
  readonly defeated: readonly string[];
};

export function questDefinition(catalog: QuestCatalog, id: QuestId): QuestDefinition {
  const definition = catalog[id];
  if (!definition) throw new Error(`Unknown quest "${id}"`);
  return definition;
}

export function questState(log: Pick<QuestLog, 'quests'>, id: QuestId): QuestState {
  const state = log.quests[id];
  if (!state) throw new Error(`Quest "${id}" is not part of this adventure`);
  return state;
}

export function questStatus(log: Pick<QuestLog, 'quests'>, id: QuestId): QuestStatus {
  return questState(log, id).status;
}

/** An approach that `attempt_approach` can take: any but a fight. */
export function attemptableApproach(
  definition: QuestDefinition,
  approachId: string,
): CheckApproach | CostApproach {
  const approach = definition.approaches.find(({ id }) => id === approachId);
  if (!approach || approach.type === 'combat') {
    throw new Error(`Quest "${definition.id}" has no approach "${approachId}" to attempt`);
  }
  return approach;
}

export function questPickup(definition: QuestDefinition, pickupId: string): QuestPickup {
  const pickup = definition.pickups.find(({ id }) => id === pickupId);
  if (!pickup) throw new Error(`Quest "${definition.id}" has no pickup "${pickupId}"`);
  return pickup;
}

/** The progress at which an objective is done. */
export function objectiveTarget(objective: QuestObjective): number {
  return objective.type === 'have_item' || objective.type === 'defeat' ? objective.quantity : 1;
}

function isDone(objective: QuestObjective, progress: QuestState['progress']): boolean {
  return (progress[objective.id] ?? 0) >= objectiveTarget(objective);
}

/** The first objective that is not done yet, or null when all are. */
export function currentObjective(
  definition: QuestDefinition,
  progress: QuestState['progress'],
): QuestObjective | null {
  return definition.objectives.find((objective) => !isDone(objective, progress)) ?? null;
}

/** The status of a quest once it is accepted, from its objectives. */
export function acceptedStatus(
  definition: QuestDefinition,
  progress: QuestState['progress'],
): 'active' | 'ready_to_turn_in' {
  return currentObjective(definition, progress) === null ? 'ready_to_turn_in' : 'active';
}

export function createQuestLog(catalog: QuestCatalog): QuestLog {
  const quests = Object.values(catalog).map((definition): [QuestId, QuestState] => [
    definition.id,
    {
      status: definition.prerequisites.length === 0 ? 'available' : 'locked',
      known: definition.knownFromStart,
      progress: Object.fromEntries(definition.objectives.map(({ id }) => [id, 0])),
      approach: null,
      closed: [],
    },
  ]);
  return { quests: Object.fromEntries(quests), flags: [], taken: [] };
}

/**
 * Items, flags and defeated enemies count at any time, also before the quest is accepted: a
 * defeated enemy never comes back, so not counting it could make the quest impossible. Talks and
 * places count only while they are the current objective of an active quest.
 */
function objectiveProgress(
  objective: QuestObjective,
  before: number,
  isCurrent: boolean,
  log: QuestLog,
  facts: QuestFacts,
): number {
  switch (objective.type) {
    case 'have_item':
      return Math.min(objective.quantity, countItem(facts.inventory, objective.itemId));
    case 'flag':
      return log.flags.includes(objective.flag) ? 1 : 0;
    case 'defeat': {
      const fallen = facts.defeated.filter((id) => id === objective.enemyId).length;
      return Math.min(objective.quantity, before + fallen);
    }
    case 'talk_to':
      return before || Number(isCurrent && facts.talkedTo.includes(objective.characterId));
    case 'reach_place':
      return before || Number(isCurrent && facts.reached.includes(objective.placeId));
  }
}

function settleQuest(
  definition: QuestDefinition,
  before: QuestState,
  log: QuestLog,
  facts: QuestFacts,
): { readonly state: QuestState; readonly events: readonly QuestEvent[] } {
  if (before.status === 'completed') return { state: before, events: [] };
  const questId = definition.id;
  const current = before.status === 'active' ? currentObjective(definition, before.progress) : null;

  const progress: Record<string, number> = {};
  const moved: QuestEvent[] = [];
  for (const objective of definition.objectives) {
    const from = before.progress[objective.id] ?? 0;
    const to = objectiveProgress(objective, from, objective === current, log, facts);
    progress[objective.id] = to;
    if (to === from) continue;
    const required = objectiveTarget(objective);
    const objectiveId = objective.id;
    moved.push({ type: 'quest_objective_progressed', questId, objectiveId, current: to, required });
  }

  let { status } = before;
  if (status === 'locked') {
    const open = definition.prerequisites.every((id) => questStatus(log, id) === 'completed');
    if (open) status = 'available';
  } else if (status !== 'available') {
    status = acceptedStatus(definition, progress);
  }

  const known =
    before.known || (status === 'available' && facts.talkedTo.includes(definition.giver));
  if (moved.length === 0 && status === before.status && known === before.known) {
    return { state: before, events: [] };
  }
  return {
    state: { ...before, status, known, progress },
    events:
      status !== before.status
        ? [{ type: 'quest_status_changed', questId, from: before.status, to: status }]
        : status === 'active'
          ? moved
          : [],
  };
}

/**
 * Brings every quest up to date with the world: progress, unlocked quests and what the hero has
 * heard of. Accepting and turning in are actions of their own. Returns the same `quests` object
 * when nothing changed.
 */
export function settleQuests(
  log: QuestLog,
  catalog: QuestCatalog,
  facts: QuestFacts,
): { readonly quests: QuestLog['quests']; readonly events: readonly QuestEvent[] } {
  const changed: Record<QuestId, QuestState> = {};
  const events: QuestEvent[] = [];
  for (const definition of Object.values(catalog)) {
    const before = questState(log, definition.id);
    const settled = settleQuest(definition, before, log, facts);
    if (settled.state !== before) changed[definition.id] = settled.state;
    events.push(...settled.events);
  }
  const quests = Object.keys(changed).length === 0 ? log.quests : { ...log.quests, ...changed };
  return { quests, events };
}
