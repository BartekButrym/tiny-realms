import {
  actionCheck,
  enemyState,
  isActionAllowed,
  isEnemyStanding,
  isInCombat,
  questStatus,
  type AbilityCheckResult,
  type GameAction,
  type GameEvent,
  type GameState,
  type QuestStatus,
} from '@tiny-realms/engine';
import {
  GM_CHECK_ACTIONS,
  GM_ITEM_IDS,
  GM_LIMITS,
  GameMasterTurnRequestSchema,
  type CheckResult,
  type DialogueLine as GameMasterLine,
  type GameMasterCheckAction,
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

const AMULET = 'lost_amulet';

/** What the contract's actions are in the engine; the contract knows only the lost amulet. */
const ENGINE_ACTIONS: Readonly<Record<GameMasterEngineAction, GameAction>> = {
  accept_quest: { type: 'accept_quest', questId: AMULET },
  return_amulet: { type: 'turn_in_quest', questId: AMULET },
  persuade_goblin: { type: 'attempt_approach', questId: AMULET, approachId: 'persuade_goblin' },
  steal_amulet: { type: 'attempt_approach', questId: AMULET, approachId: 'steal_amulet' },
  start_combat: { type: 'start_combat', encounterId: 'goblin' },
};

export function engineAction(action: GameMasterEngineAction): GameAction {
  return ENGINE_ACTIONS[action];
}

const CONTRACT_STATUS: Readonly<Record<QuestStatus, GameMasterContext['quest']['status']>> = {
  locked: 'not_started',
  available: 'not_started',
  active: 'active',
  ready_to_turn_in: 'amulet_found',
  completed: 'completed',
};

const CHECK_ACTIONS: ReadonlySet<string> = new Set(GM_CHECK_ACTIONS);
const isCheckAction = (purpose: string): purpose is GameMasterCheckAction =>
  CHECK_ACTIONS.has(purpose);

/** The items of the contract; the Game Master knows nothing of the later quests (stage 16). */
type ContractItem = GameMasterContext['player']['inventory'][number]['itemId'];
const CONTRACT_ITEMS: ReadonlySet<string> = new Set(GM_ITEM_IDS);
const isContractItem = (id: string): id is ContractItem => CONTRACT_ITEMS.has(id);

/** Objects the Game Master voices; others (the chest) keep their static text. */
export function gameMasterNpc(objectId: InteractableId): GameMasterNpcId | null {
  return objectId === 'ranger' || objectId === 'goblin' ? objectId : null;
}

export function gameMasterContext(state: GameState, npcId: GameMasterNpcId): GameMasterContext {
  const { player } = state;
  const goblin = enemyState(state, 'goblin');
  return {
    quest: { status: CONTRACT_STATUS[questStatus(state, AMULET)] },
    player: {
      hp: player.hp,
      stats: player.stats,
      inventory: player.inventory.flatMap(({ id, quantity }) =>
        isContractItem(id) ? [{ itemId: id, quantity }] : [],
      ),
      coins: player.coins,
    },
    goblin: {
      hp: goblin.hp,
      alive: isEnemyStanding(state, 'goblin'),
      hasAmulet: goblin.items.includes('ranger_amulet'),
      disposition: goblin.disposition,
    },
    inCombat: isInCombat(state),
    availableActions: NPC_ACTIONS[npcId]
      .filter((action) => isActionAllowed(state, engineAction(action)))
      .map((action) => {
        const check = actionCheck(state, engineAction(action));
        return check ? { action, check } : { action };
      }),
  };
}

/** The check the engine rolled for the last action, if it was a persuasion or a theft. */
export function checkResultFrom(events: readonly GameEvent[]): CheckResult | null {
  for (const event of events) {
    if (event.type !== 'ability_check' || !isCheckAction(event.purpose)) continue;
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
