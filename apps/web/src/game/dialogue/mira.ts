import type { GameState } from '@tiny-realms/engine';
import type { DialogueChoice } from './dialogue';
import { close, offer, says, type Conversation } from './conversation';

/** Mira as a companion. Her quest is in `fenLights.ts`. */
const mira = says('mira');

/** The reply that asks her to come along, when she can. */
export function askToJoin(state: GameState): DialogueChoice[] {
  return offer(state, 'Come with me, Mira.', { type: 'recruit_companion' });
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
