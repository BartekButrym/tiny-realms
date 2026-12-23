import { actionCheck, isActionAllowed, type GameState } from '@tiny-realms/engine';
import type { GameMasterResponse } from '@tiny-realms/shared';
import { actionLabel } from '../dialogue/conversation';
import type { DialogueChoice, DialogueLine } from '../dialogue/dialogue';
import { ABILITY_NAMES } from '../text/labels';
import { engineAction } from './request';

/** What one Game Master answer becomes in the dialogue. */
export type GameMasterTurn = {
  readonly lines: readonly [DialogueLine, ...DialogueLine[]];
  readonly choices: readonly DialogueChoice[];
};

const LEAVE: DialogueChoice = { label: 'Walk away.', effect: { type: 'close' } };

/**
 * Turns a validated AI answer into dialogue lines and replies (GDD 5.3 steps 7–8). The answer
 * is a proposal: an option that names an engine action is kept only if the engine allows that
 * action now, and a proposed check is shown with the ability and DC of the engine, not the
 * model. There is always a way out of the conversation.
 */
export function gameMasterTurn(response: GameMasterResponse, state: GameState): GameMasterTurn {
  const lines: [DialogueLine, ...DialogueLine[]] = [
    { speaker: response.speaker, text: response.narration, ai: true },
  ];

  const proposed = response.proposedCheck;
  if (proposed && isActionAllowed(state, engineAction(proposed.action))) {
    const check = actionCheck(state, engineAction(proposed.action));
    if (check) {
      lines.push({
        speaker: 'narrator',
        text: `The Game Master suggests a check: ${ABILITY_NAMES[check.ability]}, DC ${check.difficultyClass}. ${proposed.reason}`,
        ai: true,
      });
    }
  }

  const choices: DialogueChoice[] = [];
  for (const option of response.options) {
    switch (option.action) {
      case 'end_dialogue':
        choices.push({ label: option.label, effect: { type: 'close' } });
        break;
      case 'continue_dialogue':
        choices.push({ label: option.label, effect: { type: 'talk', message: option.label } });
        break;
      default: {
        const action = engineAction(option.action);
        if (isActionAllowed(state, action)) {
          choices.push({
            label: actionLabel(state, option.label, action),
            effect: { type: 'action', action },
          });
        }
      }
    }
  }
  if (!choices.some((choice) => choice.effect.type === 'close')) choices.push(LEAVE);
  return { lines, choices };
}
