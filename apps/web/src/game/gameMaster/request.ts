import {
  actionCheck,
  isActionAllowed,
  type AbilityCheckResult,
  type GameEvent,
  type GameState,
} from '@tiny-realms/engine';
import {
  GM_LIMITS,
  GameMasterTurnRequestSchema,
  type CheckResult,
  type DialogueLine as GameMasterLine,
  type GameMasterContext,
  type GameMasterEngineAction,
  type GameMasterNpcId,
  type GameMasterTrigger,
  type GameMasterTurnRequest,
} from '@tiny-realms/shared';
import type { InteractableId } from '../interactables';

/**
 * Builds what the browser sends to the AI Game Master (GDD 5.3, 5.5): a limited snapshot of
 * the engine state, the engine actions allowed in this conversation right now, the trigger and
 * the last few lines. The Game Master never sees more, and its options are filtered against
 * `availableActions` on the server and against the engine here.
 */

/** Engine actions that belong to each conversation; the rest are never offered there. */
const NPC_ACTIONS: Readonly<Record<GameMasterNpcId, readonly GameMasterEngineAction[]>> = {
  ranger: ['accept_quest', 'return_amulet'],
  goblin: ['persuade_goblin', 'steal_amulet', 'start_combat'],
};

/** Objects the Game Master voices; others (the chest) keep their static text. */
export function gameMasterNpc(objectId: InteractableId): GameMasterNpcId | null {
  return objectId === 'ranger' || objectId === 'goblin' ? objectId : null;
}

export function gameMasterContext(state: GameState, npcId: GameMasterNpcId): GameMasterContext {
  const { player, goblin } = state;
  return {
    quest: { status: state.quest.status },
    player: {
      hp: player.hp,
      stats: player.stats,
      inventory: player.inventory.map((entry) => ({ itemId: entry.id, quantity: entry.quantity })),
      coins: player.coins,
    },
    goblin: {
      hp: goblin.hp,
      alive: goblin.alive,
      hasAmulet: goblin.hasAmulet,
      disposition: goblin.disposition,
    },
    inCombat: state.combat !== null,
    availableActions: NPC_ACTIONS[npcId]
      .filter((action) => isActionAllowed(state, { type: action }))
      .map((action) => {
        const check = actionCheck({ type: action });
        return check ? { action, check } : { action };
      }),
  };
}

/** The check the engine rolled for the last action, if it was a persuasion or a theft. */
export function checkResultFrom(events: readonly GameEvent[]): CheckResult | null {
  for (const event of events) {
    if (event.type !== 'ability_check' || event.purpose === 'flee') continue;
    const check: AbilityCheckResult = event.check;
    return {
      action: event.purpose,
      ability: check.ability,
      natural: check.natural,
      modifierTotal: check.modifierTotal,
      total: check.total,
      difficultyClass: check.target,
      outcome: check.outcome,
    };
  }
  return null;
}

/** Keeps the transcript within the contract: the last lines, each one cut to the limit. */
export function recentLines(transcript: readonly GameMasterLine[]): GameMasterLine[] {
  return transcript.slice(-GM_LIMITS.recentLines).map((line) => ({
    speaker: line.speaker,
    text: line.text.slice(0, GM_LIMITS.lineText),
  }));
}

/**
 * The request for one Game Master turn. It is checked against the shared schema before it
 * leaves, so a mismatch between the engine and the contract fails here, not on the server.
 */
export function gameMasterRequest(
  npcId: GameMasterNpcId,
  state: GameState,
  trigger: GameMasterTrigger,
  transcript: readonly GameMasterLine[],
): GameMasterTurnRequest {
  return GameMasterTurnRequestSchema.parse({
    npcId,
    trigger,
    context: gameMasterContext(state, npcId),
    recentLines: recentLines(transcript),
  });
}

/** What the hero says, cut to the contract limit (option labels are short anyway). */
export function playerMessage(text: string): string {
  return text.slice(0, GM_LIMITS.playerMessage);
}
