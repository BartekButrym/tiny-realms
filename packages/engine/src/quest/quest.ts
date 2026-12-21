/**
 * Status of the "Lost amulet" quest (GDD 3.2–3.3):
 * not_started → active (the ranger asks for help) → amulet_found → completed (amulet returned).
 */
export type QuestStatus = 'not_started' | 'active' | 'amulet_found' | 'completed';

export type QuestState = { readonly id: 'lost_amulet'; readonly status: QuestStatus };

export type QuestEvent =
  /** The player talked to the ranger and agreed to help. */
  | { readonly type: 'accepted'; readonly hasAmulet: boolean }
  /** The ranger_amulet entered the player's inventory. */
  | { readonly type: 'amulet_obtained' }
  /** The player handed the amulet to the ranger. */
  | { readonly type: 'amulet_returned' };

export function createQuest(): QuestState {
  return { id: 'lost_amulet', status: 'not_started' };
}

/**
 * Pure transition. Returns the next status, or null when the event is not allowed in the
 * current one. A player who finds the amulet before meeting the ranger goes straight to
 * `amulet_found` on accepting the quest.
 */
export function nextQuestStatus(status: QuestStatus, event: QuestEvent): QuestStatus | null {
  switch (event.type) {
    case 'accepted':
      if (status !== 'not_started') return null;
      return event.hasAmulet ? 'amulet_found' : 'active';
    case 'amulet_obtained':
      // Before the quest starts the amulet is just an item; `accepted` picks it up later.
      if (status === 'not_started') return status;
      return status === 'active' ? 'amulet_found' : null;
    case 'amulet_returned':
      return status === 'amulet_found' ? 'completed' : null;
  }
}

/** Facts the completion check depends on (GDD 3.3). */
export type QuestCompletionContext = {
  readonly status: QuestStatus;
  readonly hasAmulet: boolean;
  /** The player is talking to the ranger. */
  readonly talkingToRanger: boolean;
};

export type QuestCompletionBlocker =
  'quest_not_started' | 'quest_already_completed' | 'missing_amulet' | 'not_talking_to_ranger';

/**
 * Lists why the quest cannot be completed yet; an empty list means the ranger can take the
 * amulet now. The goblin's death is not required.
 */
export function questCompletionBlockers(context: QuestCompletionContext): QuestCompletionBlocker[] {
  const blockers: QuestCompletionBlocker[] = [];
  if (context.status === 'not_started') blockers.push('quest_not_started');
  if (context.status === 'completed') blockers.push('quest_already_completed');
  if (!context.hasAmulet && context.status !== 'completed') blockers.push('missing_amulet');
  if (!context.talkingToRanger) blockers.push('not_talking_to_ranger');
  return blockers;
}

export function canCompleteQuest(context: QuestCompletionContext): boolean {
  return questCompletionBlockers(context).length === 0;
}
