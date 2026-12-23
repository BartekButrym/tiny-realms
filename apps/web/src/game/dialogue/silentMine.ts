import { MINE_FREE, questState, type GameState } from '@tiny-realms/engine';
import { textFor } from '../../i18n/script';
import { texts } from '../../i18n/texts';
import type { DialogueScript } from './dialogue';
import {
  close,
  isBridgeOpen,
  isClosed,
  narrator,
  offer,
  says,
  type Conversation,
} from './conversation';

/** The silent mine, the finale: the blacksmith, the cyclops in the arena and the old shaft. */
const MINE = { questId: 'silent_mine' } as const;

const blacksmith = says('blacksmith');
const mira = says('mira');

const quest = (state: GameState) => questState(state, MINE.questId);
const isFree = (state: GameState) => state.flags.includes(MINE_FREE);

export function blacksmithConversation(state: GameState): Conversation {
  const { mine: words, replies } = texts().conversations;
  const { status, approach } = quest(state);
  const accept = { type: 'accept_quest', ...MINE } as const;
  switch (status) {
    case 'locked':
      return {
        lines: [
          ...blacksmith(words.locked),
          ...blacksmith(isBridgeOpen(state) ? words.noCart : words.horseshoes),
        ],
        choices: [close(replies.farewell)],
      };
    case 'available':
      if (isFree(state)) {
        return {
          lines: blacksmith(words.freeAlready),
          choices: [...offer(state, words.itWasMe, accept), close(replies.maybeLater)],
        };
      }
      return {
        lines: blacksmith(words.offer),
        choices: [...offer(state, words.accept, accept), close(replies.maybeLater)],
      };
    case 'active':
      return {
        lines: [
          ...blacksmith(words.active),
          ...blacksmith(
            isClosed(state, MINE.questId, 'collapse_shaft') ? words.shaftFailed : words.aboutShaft,
          ),
        ],
        choices: [close(replies.onMyWay)],
      };
    case 'ready_to_turn_in':
      return {
        lines: [
          ...blacksmith(textFor(words.done, approach) ?? words.ready),
          ...blacksmith(words.tellMe),
        ],
        choices: [
          ...offer(state, words.turnIn, { type: 'turn_in_quest', ...MINE }),
          close(words.giveMeAMoment),
        ],
      };
    case 'completed':
      return { lines: blacksmith(words.completed), choices: [close(replies.farewell)] };
  }
}

/** What is told once the monsters are gone, by how that came about. */
function freedLines(approach: string | null): DialogueScript {
  const words = texts().conversations.mine;
  switch (approach) {
    case 'collapse_shaft':
      return narrator(words.collapsed);
    case 'treat_wound':
      return [...narrator(words.treated), ...mira(words.treatedMira)];
    default:
      return narrator(words.nothingMoves);
  }
}

/** What is said right after the monsters have left. */
function freedConversation(state: GameState): Conversation {
  const words = texts().conversations.mine;
  return {
    lines: [...freedLines(quest(state).approach), ...narrator(words.dustSettles)],
    choices: [close(words.catchBreath)],
  };
}

/** The cyclops and its skulls at the end of the rails. */
export function cyclopsConversation(state: GameState): Conversation {
  if (isFree(state)) return freedConversation(state);
  const { mine: words, replies } = texts().conversations;
  const treat = offer(state, words.treat, {
    type: 'attempt_approach',
    approachId: 'treat_wound',
    ...MINE,
  });
  const shaftFailed = isClosed(state, MINE.questId, 'collapse_shaft');
  return {
    lines: [
      ...narrator(words.cyclops),
      ...narrator(shaftFailed ? words.shaftGuarded : words.shaftBehind),
      ...(treat.length > 0 ? mira(words.miraWait) : []),
    ],
    choices: [
      ...treat,
      ...offer(state, words.attack, { type: 'start_combat', encounterId: 'silent_mine' }),
      close(replies.backAway),
    ],
  };
}

/** The shaft behind them. */
export function mineShaftConversation(state: GameState): Conversation {
  if (isFree(state)) return freedConversation(state);
  const { mine: words, replies } = texts().conversations;
  if (isClosed(state, MINE.questId, 'collapse_shaft')) {
    return { lines: narrator(words.propWedged), choices: [close(replies.stepBack)] };
  }
  return {
    lines: narrator(words.shaft),
    choices: [
      ...offer(state, words.kick, {
        type: 'attempt_approach',
        approachId: 'collapse_shaft',
        ...MINE,
      }),
      close(replies.stepBack),
    ],
  };
}
