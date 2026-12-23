import { questState, type GameState } from '@tiny-realms/engine';
import { textFor } from '../../i18n/script';
import { texts } from '../../i18n/texts';
import { close, isClosed, narrator, offer, says, type Conversation } from './conversation';

/** The broken bridge: the village elder, and the bridge itself. */
const BRIDGE = { questId: 'broken_bridge' } as const;

const elder = says('elder');

export function elderConversation(state: GameState): Conversation {
  const { bridge: words, replies } = texts().conversations;
  const { status, approach } = questState(state, BRIDGE.questId);
  const accept = { type: 'accept_quest', ...BRIDGE } as const;
  switch (status) {
    case 'locked':
    case 'available':
      if (approach !== null) {
        return {
          lines: [
            ...elder(words.welcomeAfter),
            ...elder(textFor(words.done, approach) ?? words.doneBySomebody),
            ...elder(words.wasItYou),
          ],
          choices: [...offer(state, words.itWasMe, accept), close(replies.maybeLater)],
        };
      }
      return {
        lines: elder(words.offer),
        choices: [...offer(state, words.accept, accept), close(replies.maybeLater)],
      };
    case 'active':
      return {
        lines: [
          ...elder(
            isClosed(state, BRIDGE.questId, 'lift_stones') ? words.activeNoStones : words.active,
          ),
          ...elder(words.whereTimber),
        ],
        choices: [
          ...offer(state, words.giveTimber, {
            type: 'attempt_approach',
            approachId: 'bring_timber',
            ...BRIDGE,
          }),
          ...offer(state, words.giveCoins, {
            type: 'attempt_approach',
            approachId: 'pay_masons',
            ...BRIDGE,
          }),
          close(words.backSoon),
        ],
      };
    case 'ready_to_turn_in':
      return {
        lines: [...elder(textFor(words.done, approach) ?? words.ready), ...elder(words.sayTheWord)],
        choices: [
          ...offer(state, words.open, { type: 'turn_in_quest', ...BRIDGE }),
          close(replies.notYet),
        ],
      };
    case 'completed':
      return { lines: elder(words.completed), choices: [close(replies.farewell)] };
  }
}

/** The bridge while it cannot be crossed; afterwards there is nothing to examine. */
export function brokenBridgeConversation(state: GameState): Conversation {
  const { bridge: words, replies } = texts().conversations;
  if (questState(state, BRIDGE.questId).approach !== null) {
    return { lines: narrator(words.waitsForElder), choices: [close(replies.stepBack)] };
  }
  if (isClosed(state, BRIDGE.questId, 'lift_stones')) {
    return { lines: narrator(words.stonesSank), choices: [close(replies.stepBack)] };
  }
  return {
    lines: narrator(words.broken),
    choices: [
      ...offer(state, words.lift, {
        type: 'attempt_approach',
        approachId: 'lift_stones',
        ...BRIDGE,
      }),
      close(replies.stepBack),
    ],
  };
}
