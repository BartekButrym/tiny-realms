import { MIRA_FREE, questState, type GameState } from '@tiny-realms/engine';
import { textFor } from '../../i18n/script';
import { texts } from '../../i18n/texts';
import type { DialogueChoice, DialogueLine } from './dialogue';
import {
  close,
  isBridgeOpen,
  isClosed,
  narrator,
  offer,
  says,
  type Conversation,
} from './conversation';

/** The lost healer: the innkeeper, Mira, and what keeps her on her island in Gloomfen. */
const HEALER = { questId: 'lost_healer' } as const;

const innkeeper = says('innkeeper');
const mira = says('mira');

const quest = (state: GameState) => questState(state, HEALER.questId);
const isFree = (state: GameState) => state.flags.includes(MIRA_FREE);

/** What the innkeeper has to say besides the bed: about Mira, and the replies to it. */
export function innkeeperNews(state: GameState): {
  readonly lines: readonly DialogueLine[];
  readonly choices: readonly DialogueChoice[];
} {
  const words = texts().conversations.healer;
  const bridge = isBridgeOpen(state) ? innkeeper(words.bridgeNews) : [];
  const accept = { type: 'accept_quest', ...HEALER } as const;
  switch (quest(state).status) {
    case 'locked':
    case 'available':
      if (isFree(state)) {
        return {
          lines: [...bridge, ...innkeeper(words.freeAlready)],
          choices: offer(state, words.itWasMe, accept),
        };
      }
      return {
        lines: [...bridge, ...innkeeper(words.offer)],
        choices: offer(state, words.accept, accept),
      };
    case 'active':
      return { lines: [...bridge, ...innkeeper(words.active)], choices: [] };
    case 'ready_to_turn_in':
      return {
        lines: innkeeper(words.ready),
        choices: offer(state, words.turnIn, { type: 'turn_in_quest', ...HEALER }),
      };
    case 'completed':
      return { lines: [...bridge, ...innkeeper(words.completed)], choices: [] };
  }
}

/** What is said right after a check has freed Mira, at the mushrooms or at the tree. */
function freedConversation(state: GameState): Conversation {
  const { healer: words, replies } = texts().conversations;
  return {
    lines: [
      ...narrator(textFor(words.freed, quest(state).approach) ?? words.wayIsClear),
      ...mira(words.thanks),
    ],
    choices: [close(replies.seeYouAtInn)],
  };
}

/** The mushrooms on the neck; Mira calls over from behind the trunk. */
export function islandMushroomsConversation(state: GameState): Conversation {
  if (isFree(state)) return freedConversation(state);
  const { healer: words, replies } = texts().conversations;
  const hasFailed = isClosed(state, HEALER.questId, 'sneak_past');
  const treeFailed = isClosed(state, HEALER.questId, 'heave_trunk');
  return {
    lines: [
      ...narrator(words.mushrooms),
      ...mira(hasFailed ? words.watched : words.careful),
      ...(treeFailed ? [] : mira(words.shakeThem)),
    ],
    choices: [
      ...offer(state, words.sneak, {
        type: 'attempt_approach',
        approachId: 'sneak_past',
        ...HEALER,
      }),
      ...offer(state, words.attack, { type: 'start_combat', encounterId: 'island_mushrooms' }),
      close(replies.backAway),
    ],
  };
}

/** The crown of the fallen tree, on the bank behind the pool. */
export function fallenTrunkConversation(state: GameState): Conversation {
  if (isFree(state)) return freedConversation(state);
  const { healer: words, replies } = texts().conversations;
  if (isClosed(state, HEALER.questId, 'heave_trunk')) {
    return { lines: narrator(words.treeStuck), choices: [close(replies.stepBack)] };
  }
  return {
    lines: narrator(words.tree),
    choices: [
      ...offer(state, words.heave, {
        type: 'attempt_approach',
        approachId: 'heave_trunk',
        ...HEALER,
      }),
      close(replies.stepBack),
    ],
  };
}

/** Mira behind the trunk, once somebody can get to her. */
export function trappedMiraConversation(state: GameState): Conversation {
  const { healer: words, replies } = texts().conversations;
  if (!isFree(state)) {
    return { lines: mira(words.trapped), choices: [close(words.holdOn)] };
  }
  return { lines: mira(words.free), choices: [close(replies.seeYouAtInn)] };
}
