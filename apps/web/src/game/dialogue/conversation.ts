import {
  BRIDGE_OPEN,
  actionCheck,
  isActionAllowed,
  questState,
  type GameAction,
  type GameState,
  type QuestId,
} from '@tiny-realms/engine';
import type { Script } from '../../i18n/script';
import { texts } from '../../i18n/texts';
import { checkLabel, signed } from '../text/labels';
import type { DialogueChoice, DialogueLine, DialogueScript, DialogueSpeaker } from './dialogue';

/** What the static conversations are put together from; their words are in `i18n`. */
export type Conversation = {
  readonly lines: DialogueScript;
  readonly choices: readonly DialogueChoice[];
};

export const close = (label: string): DialogueChoice => ({ label, effect: { type: 'close' } });

/**
 * "Try to persuade the goblin (Charisma, DC 12)": checks show their ability and DC up front, and
 * what Mira adds.
 * The numbers always come from the engine, also under labels written by the Game Master.
 */
export function actionLabel(state: GameState, label: string, action: GameAction): string {
  const check = actionCheck(state, action);
  if (!check) return label;
  const { ability, difficultyClass, assistBonus } = check;
  const help = assistBonus ? `, ${texts().labels.mira} ${signed(assistBonus)}` : '';
  return `${label} (${checkLabel(ability, difficultyClass)}${help})`;
}

/** The reply that asks for `action`, or nothing when the rules would refuse it right now. */
export function offer(state: GameState, label: string, action: GameAction): DialogueChoice[] {
  if (!isActionAllowed(state, action)) return [];
  return [{ label: actionLabel(state, label, action), effect: { type: 'action', action } }];
}

/** One line of somebody, or several in a row. */
export const says =
  (speaker: DialogueSpeaker) =>
  (words: string | Script): DialogueScript => {
    const line = (text: string): DialogueLine => ({ speaker, text });
    if (typeof words === 'string') return [line(words)];
    const [first, ...rest] = words;
    return [line(first), ...rest.map(line)];
  };
export const narrator = says('narrator');

export const isBridgeOpen = (state: GameState) => state.flags.includes(BRIDGE_OPEN);

/** Whether this approach of a quest has failed for good. */
export function isClosed(state: GameState, questId: QuestId, approachId: string): boolean {
  return questState(state, questId).closed.includes(approachId);
}
