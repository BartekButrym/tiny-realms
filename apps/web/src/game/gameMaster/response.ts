import {
  QUESTS,
  REST_COST,
  actionCheck,
  isActionAllowed,
  questDefinition,
  type GameAction,
  type GameState,
} from '@tiny-realms/engine';
import type { GameMasterAiResponse } from '@tiny-realms/shared';
import { texts } from '../../i18n/texts';
import { actionLabel } from '../dialogue/conversation';
import type { DialogueChoice, DialogueLine } from '../dialogue/dialogue';
import { checkLabel, coinsLabel, itemsLabel } from '../text/labels';

/** What one Game Master answer becomes in the dialogue. */
export type GameMasterTurn = {
  readonly lines: readonly [DialogueLine, ...DialogueLine[]];
  readonly choices: readonly DialogueChoice[];
};

/** What the hero gives up for an action: "15 coins", "Bundle of timber ×3", or nothing. */
function priceOf(action: GameAction): string | null {
  if (action.type === 'rest') {
    const coins = REST_COST[action.place];
    return coins > 0 ? coinsLabel(coins) : null;
  }
  if (action.type !== 'attempt_approach') return null;
  const { approaches } = questDefinition(QUESTS, action.questId);
  const approach = approaches.find(({ id }) => id === action.approachId);
  if (approach?.type === 'combat' || !approach?.cost) return null;
  const { coins = 0, items = [] } = approach.cost;
  const parts = [
    ...(coins > 0 ? [coinsLabel(coins)] : []),
    ...items.map(({ itemId, quantity }) => itemsLabel(itemId, quantity)),
  ];
  return parts.length > 0 ? parts.join(', ') : null;
}

/** The words are the model's; the check and the price behind them are the engine's. */
function aiLabel(state: GameState, label: string, action: GameAction): string {
  const price = priceOf(action);
  return actionLabel(state, price === null ? label : `${label} (${price})`, action);
}

/**
 * Turns a validated AI answer into dialogue lines and replies (GDD 5.3 steps 7–8). The answer
 * is a proposal: an option that names an engine action is kept only if the engine allows that
 * action now, and a proposed check is shown with the ability and DC of the engine, not the
 * model. There is always a way out of the conversation.
 */
export function gameMasterTurn(response: GameMasterAiResponse, state: GameState): GameMasterTurn {
  const words = texts().ui.dialogue;
  const lines: [DialogueLine, ...DialogueLine[]] = [
    { speaker: response.speaker, text: response.narration, byGameMaster: true },
  ];

  const proposed = response.proposedCheck;
  if (proposed) {
    const { questId, approachId, reason } = proposed;
    const action = { type: 'attempt_approach', questId, approachId } as const;
    const check = isActionAllowed(state, action) ? actionCheck(state, action) : null;
    if (check) {
      lines.push({
        speaker: 'narrator',
        text: words.suggests(checkLabel(check.ability, check.difficultyClass), reason),
        byGameMaster: true,
      });
    }
  }

  const choices = response.options.flatMap(({ label, action }): DialogueChoice[] => {
    switch (action.type) {
      case 'end_dialogue':
        return [{ label, effect: { type: 'close' } }];
      case 'continue_dialogue':
        return [{ label, effect: { type: 'talk', message: label } }];
      default:
        if (!isActionAllowed(state, action)) return [];
        return [{ label: aiLabel(state, label, action), effect: { type: 'action', action } }];
    }
  });
  if (!choices.some((choice) => choice.effect.type === 'close')) {
    choices.push({ label: words.leave, effect: { type: 'close' } });
  }
  return { lines, choices };
}
