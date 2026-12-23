import {
  actionCheck,
  questStatus,
  type GameAction,
  type GameEvent,
  type GameState,
} from '@tiny-realms/engine';
import {
  EngineActionSchema,
  GM_LIMITS,
  GM_NPC_IDS,
  GameMasterTurnRequestSchema,
  type AvailableAction,
  type DialogueLine as GameMasterLine,
  type GameMasterNpcId,
  type GameMasterTrigger,
  type GameMasterTurnRequest,
} from '@tiny-realms/shared';
import { useLanguage } from '../../i18n/language';
import type { DialogueChoice } from '../dialogue/dialogue';
import type { ConversationId } from '../interactables';
import { gameMasterFacts } from './facts';

/**
 * Builds what the browser sends to the AI Game Master (GDD 5.3, 5.5): a few facts of the engine
 * state, the engine actions allowed in this conversation right now, the trigger and the last few
 * lines. The Game Master never sees more, and its options are checked against `availableActions` on
 * the server and against the engine here.
 */

const NPC_IDS: ReadonlySet<string> = new Set(GM_NPC_IDS);
const isNpc = (id: string): id is GameMasterNpcId => NPC_IDS.has(id);

/** Who of the Game Master's characters is talked to at an object; null keeps its static text. */
export function gameMasterNpc(objectId: ConversationId, state: GameState): GameMasterNpcId | null {
  // While its quest is locked the ghost has no eyes for the living, and nothing to say.
  if (objectId === 'fen_ghost') {
    return questStatus(state, 'fen_lights') === 'locked' ? null : 'ghost';
  }
  if (objectId === 'mira_trapped') return 'mira';
  return isNpc(objectId) ? objectId : null;
}

/**
 * The actions of a conversation: exactly those the static one offers at this moment, with the check
 * of the engine. So the AI can lead to nothing that is not possible without it.
 */
export function availableActions(
  state: GameState,
  choices: readonly DialogueChoice[],
): AvailableAction[] {
  return choices.flatMap(({ effect }) => {
    if (effect.type !== 'action') return [];
    const action = EngineActionSchema.parse(effect.action);
    const check = actionCheck(state, effect.action);
    return [check ? { action, check } : { action }];
  });
}

/** What the Game Master is told after an action: the roll of the engine, if there was one. */
export function triggerAfter(
  action: GameAction,
  events: readonly GameEvent[],
  message: string,
): GameMasterTrigger {
  const rolled = events.find((event) => event.type === 'ability_check');
  if (action.type === 'attempt_approach' && rolled) {
    const { ability, natural, modifierTotal, total, target, outcome } = rolled.check;
    const { questId, approachId } = action;
    const roll = { ability, natural, modifierTotal, total, difficultyClass: target, outcome };
    // The contract checks the ids before the request leaves.
    const check = { questId, approachId, ...roll };
    return { type: 'check_result', check } as GameMasterTrigger;
  }
  return {
    type: 'action_result',
    action: EngineActionSchema.parse(action),
    playerMessage: playerMessage(message),
  };
}

/** Keeps the transcript within the contract: the last lines, each one cut to the limit. */
export function recentLines(transcript: readonly GameMasterLine[]): GameMasterLine[] {
  return transcript.slice(-GM_LIMITS.recentLines).map((line) => ({
    speaker: line.speaker,
    text: line.text.slice(0, GM_LIMITS.lineText),
  }));
}

/**
 * The request for one Game Master turn; `choices` are those of the static conversation. It is
 * checked against the shared schema before it leaves and throws when the two do not fit: the caller
 * then shows the static conversation.
 */
export function gameMasterRequest(
  npcId: GameMasterNpcId,
  state: GameState,
  trigger: GameMasterTrigger,
  transcript: readonly GameMasterLine[],
  choices: readonly DialogueChoice[],
): GameMasterTurnRequest {
  return GameMasterTurnRequestSchema.parse({
    language: useLanguage.getState().language,
    npcId,
    trigger,
    context: {
      ...gameMasterFacts(state, npcId),
      availableActions: availableActions(state, choices),
    },
    recentLines: recentLines(transcript),
  });
}

/** What the hero says, cut to the contract limit (option labels are short anyway). */
export function playerMessage(text: string): string {
  return text.slice(0, GM_LIMITS.playerMessage);
}
