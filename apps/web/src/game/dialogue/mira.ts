import type { GameState } from '@tiny-realms/engine';
import { texts } from '../../i18n/texts';
import type { DialogueChoice } from './dialogue';
import { close, offer, says, type Conversation } from './conversation';

/** Mira as a companion. Her quest is in `fenLights.ts`. */
const mira = says('mira');

/** The reply that asks her to come along, when she can. */
export function askToJoin(state: GameState): DialogueChoice[] {
  return offer(state, texts().conversations.mira.askToJoin, { type: 'recruit_companion' });
}

/** The reply that sends her back to the inn, while she is with the hero. */
export function askToWait(state: GameState): DialogueChoice[] {
  return offer(state, texts().conversations.mira.askToWait, { type: 'dismiss_companion' });
}

/** What she says before she goes. */
export function miraLeavesConversation(): Conversation {
  const words = texts().conversations.mira;
  return { lines: mira(words.leaves), choices: [close(words.seeYouThere)] };
}

/** What she says right after she has joined. */
export function miraJoinsConversation(): Conversation {
  const { mira: words, replies } = texts().conversations;
  return { lines: mira(words.joins), choices: [close(replies.letUsGo)] };
}
