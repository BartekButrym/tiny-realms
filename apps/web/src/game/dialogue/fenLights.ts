import {
  GHOST_AT_REST,
  hasItem,
  isCompanionFollowing,
  questState,
  type GameState,
} from '@tiny-realms/engine';
import { textFor } from '../../i18n/script';
import { texts } from '../../i18n/texts';
import type { DialogueScript } from './dialogue';
import { close, isClosed, narrator, offer, says, type Conversation } from './conversation';
import { askToJoin, askToWait } from './mira';

/** Fen lights: Mira at the inn, the ghost in the graveyard of Gloomfen, and its grave. */
const LIGHTS = { questId: 'fen_lights' } as const;

const mira = says('mira');
const ghost = says('ghost');

const quest = (state: GameState) => questState(state, LIGHTS.questId);
const isAtRest = (state: GameState) => state.flags.includes(GHOST_AT_REST);
const hasMedallion = (state: GameState) => hasItem(state.player.inventory, 'medallion', 1);

/** Asks her along, or sends her to the inn. */
const company = (state: GameState) => [...askToJoin(state), ...askToWait(state)];

/** Mira with her quest: back at the inn, or beside the hero. */
export function miraConversation(state: GameState): Conversation {
  const { lights: words, replies } = texts().conversations;
  const { status, approach } = quest(state);
  const beside = isCompanionFollowing(state);
  const greeting = mira(beside ? words.greetingBeside : words.greeting);
  const accept = { type: 'accept_quest', ...LIGHTS } as const;
  switch (status) {
    case 'locked':
    case 'available':
      if (isAtRest(state)) {
        return {
          lines: [...greeting, ...mira(words.goneAlready)],
          choices: [
            ...offer(state, words.itWasMe, accept),
            ...company(state),
            close(replies.maybeLater),
          ],
        };
      }
      return {
        lines: [...greeting, ...mira(words.offer), ...mira(beside ? words.askBeside : words.ask)],
        choices: [
          ...offer(state, words.accept, accept),
          ...company(state),
          close(replies.maybeLater),
        ],
      };
    case 'active':
      return {
        lines: [
          ...mira(words.where),
          ...mira(hasMedallion(state) ? words.aboutMedallion : words.advice),
        ],
        choices: [...company(state), close(beside ? replies.letUsGo : replies.onMyWay)],
      };
    case 'ready_to_turn_in':
      return {
        lines: [
          ...mira(beside ? words.readyBeside : words.ready),
          ...mira(textFor(beside ? words.doneBeside : words.done, approach) ?? words.itWorked),
        ],
        choices: [
          ...offer(state, words.turnIn, { type: 'turn_in_quest', ...LIGHTS }),
          ...company(state),
          close(replies.notYet),
        ],
      };
    case 'completed':
      return {
        lines: [...mira(words.completed), ...mira(beside ? words.ifHurtBeside : words.ifHurt)],
        choices: [...company(state), close(beside ? words.letUsGoOn : replies.farewell)],
      };
  }
}

function restLines(approach: string | null): DialogueScript {
  const { comforted, buried, quiet } = texts().conversations.lights;
  switch (approach) {
    case 'comfort_ghost':
      return [...ghost(comforted.ghost), ...narrator(comforted.narrator)];
    case 'bury_medallion':
      return [...narrator(buried.narrator), ...ghost(buried.ghost)];
    default:
      return narrator(quiet);
  }
}

/** What is said right after the ghost has found its rest, at the ghost or at the grave. */
function restConversation(state: GameState): Conversation {
  return {
    lines: restLines(quest(state).approach),
    choices: [close(texts().conversations.lights.restWell)],
  };
}

/** The ghost over the graves. Before Mira is back at the inn it has no eyes for the living. */
export function ghostConversation(state: GameState): Conversation {
  if (isAtRest(state)) return restConversation(state);
  const { lights: words, replies } = texts().conversations;
  if (quest(state).status === 'locked') {
    return { lines: narrator(words.ghostTooEarly), choices: [close(words.leaveIt)] };
  }
  const medallion = ghost(hasMedallion(state) ? words.youCarryIt : words.myMedallion);
  const lines: DialogueScript = isClosed(state, LIGHTS.questId, 'comfort_ghost')
    ? [...ghost(words.onlyWords), ...medallion]
    : [...narrator(words.ghostTurns), ...ghost(words.ghostSpeaks), ...medallion];
  const comfort = offer(state, words.comfort, {
    type: 'attempt_approach',
    approachId: 'comfort_ghost',
    ...LIGHTS,
  });
  const advice = comfort.length > 0 && isCompanionFollowing(state) ? mira(words.miraAdvice) : [];
  return {
    lines: [...lines, ...advice],
    choices: [
      ...comfort,
      ...offer(state, words.attack, { type: 'start_combat', encounterId: 'fen_ghost' }),
      close(replies.backAway),
    ],
  };
}

/** The cross by the broken wall. */
export function ghostGraveConversation(state: GameState): Conversation {
  if (isAtRest(state)) return restConversation(state);
  const { lights: words, replies } = texts().conversations;
  const bury = offer(state, words.bury, {
    type: 'attempt_approach',
    approachId: 'bury_medallion',
    ...LIGHTS,
  });
  return {
    lines: [
      ...narrator(words.cross),
      ...narrator(bury.length > 0 ? words.hollowFits : words.hollow),
    ],
    choices: [...bury, close(replies.stepBack)],
  };
}
