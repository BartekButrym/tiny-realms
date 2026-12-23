import type { GameState } from '@tiny-realms/engine';
import type { DialogueChoice } from './dialogue';
import { close, offer, says, type Conversation } from './conversation';

/** Mira as a companion. Her quest is in `fenLights.ts`. */
const mira = says('mira');

/** The reply that asks her to come along, when she can. */
export function askToJoin(state: GameState): DialogueChoice[] {
  return offer(state, 'Come with me, Mira.', { type: 'recruit_companion' });
}

/** The reply that sends her back to the inn, while she is with the hero. */
export function askToWait(state: GameState): DialogueChoice[] {
  return offer(state, 'Wait for me at the inn.', { type: 'dismiss_companion' });
}

/** What she says before she goes. */
export function miraLeavesConversation(): Conversation {
  return {
    lines: [
      mira('My feet could do with a rest, I admit. You will find me at the inn, by the soup.'),
      mira('Come and get me when you need me. And do not get stabbed in the meantime!'),
    ],
    choices: [close('See you there.')],
  };
}

/** What she says right after she has joined. */
export function miraJoinsConversation(): Conversation {
  return {
    lines: [
      mira('With you? I have sat still long enough! Herbs, bandages, my good hat… done.'),
      mira('Lead the way. I will be right behind you.'),
    ],
    choices: [close('Let us go.')],
  };
}
