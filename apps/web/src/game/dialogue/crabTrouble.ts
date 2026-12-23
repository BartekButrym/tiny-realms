import { questState, type GameState } from '@tiny-realms/engine';
import { textFor } from '../../i18n/script';
import { texts } from '../../i18n/texts';
import {
  close,
  isBridgeOpen,
  isClosed,
  narrator,
  offer,
  says,
  type Conversation,
} from './conversation';

/** Crab trouble: the fisherman of Mirror Lake, and the crabs at his crates. */
const CRABS = { questId: 'crab_trouble' } as const;

const fisherman = says('fisherman');

export function fishermanConversation(state: GameState): Conversation {
  const { crabs: words, replies } = texts().conversations;
  const { status, approach } = questState(state, CRABS.questId);
  const accept = { type: 'accept_quest', ...CRABS } as const;
  const news = isBridgeOpen(state) ? fisherman(words.bridgeNews) : [];
  switch (status) {
    case 'locked':
    case 'available':
      if (approach !== null) {
        return {
          lines: [
            ...fisherman(words.goneAlready),
            ...fisherman(textFor(words.done, approach) ?? words.doneBySomebody),
            ...fisherman(words.wasItYou),
            ...news,
          ],
          choices: [...offer(state, words.itWasMe, accept), close(replies.maybeLater)],
        };
      }
      return {
        lines: [...fisherman(words.offer), ...news],
        choices: [...offer(state, words.accept, accept), close(replies.maybeLater)],
      };
    case 'active':
      return {
        lines: [
          ...fisherman(
            isClosed(state, CRABS.questId, 'lure_crabs') ? words.activeNoBait : words.active,
          ),
          ...fisherman(words.where),
        ],
        choices: [close(words.onIt)],
      };
    case 'ready_to_turn_in':
      return {
        lines: fisherman(textFor(words.done, approach) ?? words.ready),
        choices: [
          ...offer(state, words.turnIn, { type: 'turn_in_quest', ...CRABS }),
          close(replies.notYet),
        ],
      };
    case 'completed':
      return {
        lines: [...fisherman(words.completed), ...news],
        choices: [close(replies.farewell)],
      };
  }
}

/** The crabs while they are there, and the moment they leave. */
export function crabsConversation(state: GameState): Conversation {
  const { crabs: words, replies } = texts().conversations;
  if (questState(state, CRABS.questId).approach !== null) {
    return { lines: narrator(words.leave), choices: [close(words.wipeHands)] };
  }
  return {
    lines: narrator(isClosed(state, CRABS.questId, 'lure_crabs') ? words.wary : words.plunder),
    choices: [
      ...offer(state, words.lure, {
        type: 'attempt_approach',
        approachId: 'lure_crabs',
        ...CRABS,
      }),
      ...offer(state, words.attack, { type: 'start_combat', encounterId: 'pier_crabs' }),
      close(replies.backAway),
    ],
  };
}
