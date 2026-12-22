import { MIRA_FREE, questState, type GameState } from '@tiny-realms/engine';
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
  const bridge = isBridgeOpen(state)
    ? [innkeeper('Did you hear? The bridge stands again! The masons drank half my cellar on it.')]
    : [];
  const accept = { type: 'accept_quest', ...HEALER } as const;
  switch (quest(state).status) {
    case 'locked':
    case 'available':
      if (isFree(state)) {
        return {
          lines: [
            ...bridge,
            innkeeper(
              'You have seen Mira, our healer? In Gloomfen? And she is well? Say that again!',
            ),
          ],
          choices: offer(state, 'Mira is free. She is on her way.', accept),
        };
      }
      return {
        lines: [
          ...bridge,
          innkeeper(
            'Mira, our healer, went to pick herbs in Gloomfen, and she is not back yet. She has never been gone this long.',
          ),
        ],
        choices: offer(state, 'I will look for Mira.', accept),
      };
    case 'active':
      return {
        lines: [
          ...bridge,
          innkeeper(
            'Any sign of Mira? The best herbs grow on a small island in the south of Gloomfen. She always goes there.',
          ),
        ],
        choices: [],
      };
    case 'ready_to_turn_in':
      return {
        lines: [
          innkeeper('You are covered in mud up to your ears. Does that mean… did you find her?'),
        ],
        choices: offer(state, 'Mira is safe. She is on her way.', {
          type: 'turn_in_quest',
          ...HEALER,
        }),
      };
    case 'completed':
      return {
        lines: [
          ...bridge,
          innkeeper(
            'Mira is back, and the whole house smells of herbs. I will never complain about it again.',
          ),
        ],
        choices: [],
      };
  }
}

const FREED_LINES: Readonly<Record<string, DialogueLine>> = {
  sneak_past: narrator(
    'You slip between the caps without a sound. Mira hands you a smoking bundle of herbs over the trunk. One breath of it, and the mushrooms shuffle off into the pool.',
  ),
  heave_trunk: narrator(
    'You heave the crown out of the mud and let it fall. The whole island jumps. The mushrooms, who listen with their feet, dive into the pool in terror.',
  ),
  fight_mushrooms: narrator('Nothing stands on the way to the island any more.'),
};

/** What is said right after a check has freed Mira, at the mushrooms or at the tree. */
function freedConversation(state: GameState): Conversation {
  const first = FREED_LINES[quest(state).approach ?? ''] ?? narrator('The way to Mira is clear.');
  return {
    lines: [
      first,
      mira('Ha! Did you see them run? Thank you, stranger! I am Mira.'),
      mira('Go ahead and tell the innkeeper. I will pack my herbs and follow you.'),
    ],
    choices: [close('See you at the inn.')],
  };
}

/** The mushrooms on the neck; Mira calls over from behind the trunk. */
export function islandMushroomsConversation(state: GameState): Conversation {
  if (isFree(state)) return freedConversation(state);
  const hasFailed = isClosed(state, HEALER.questId, 'sneak_past');
  const treeFailed = isClosed(state, HEALER.questId, 'heave_trunk');
  return {
    lines: [
      narrator(
        'Two poisonous mushrooms sway on the only way to the island. Somebody waves from behind a fallen tree.',
      ),
      hasFailed
        ? mira('They are watching you now! You will not get past them unseen again.')
        : mira(
            'Careful! I have herbs they cannot stand the smoke of. Get past them to me, quietly!',
          ),
      ...(treeFailed
        ? []
        : [
            mira(
              'Or shake them off! They feel every step. The top of this tree lies on the bank behind the pool.',
            ),
          ]),
    ],
    choices: [
      ...offer(state, 'Sneak past the mushrooms.', {
        type: 'attempt_approach',
        approachId: 'sneak_past',
        ...HEALER,
      }),
      ...offer(state, 'Attack the mushrooms.', {
        type: 'start_combat',
        encounterId: 'island_mushrooms',
      }),
      close('Back away.'),
    ],
  };
}

/** The crown of the fallen tree, on the bank behind the pool. */
export function fallenTrunkConversation(state: GameState): Conversation {
  if (isFree(state)) return freedConversation(state);
  if (isClosed(state, HEALER.questId, 'heave_trunk')) {
    return {
      lines: [narrator('The tree has settled deeper into the mud. You will not move it again.')],
      choices: [close('Step back.')],
    };
  }
  return {
    lines: [
      narrator(
        'The crown of a dead tree sticks out of the mud. Its trunk lies across a small island.',
      ),
      narrator(
        'Two mushrooms stand over there, and somebody behind the trunk. If the tree came down hard, the ground would shake.',
      ),
    ],
    choices: [
      ...offer(state, 'Heave the tree up and let it crash down.', {
        type: 'attempt_approach',
        approachId: 'heave_trunk',
        ...HEALER,
      }),
      close('Step back.'),
    ],
  };
}

/** Mira behind the trunk, once somebody can get to her. */
export function trappedMiraConversation(state: GameState): Conversation {
  if (!isFree(state)) {
    return {
      lines: [mira('Watch out for the mushrooms! I cannot get past them.')],
      choices: [close('Hold on.')],
    };
  }
  return {
    lines: [
      mira(
        'Thank you, stranger! I am Mira. Two days with those mushrooms, and not one word out of them.',
      ),
      mira('Go ahead and tell the innkeeper I am well. I will pack my herbs and follow you.'),
    ],
    choices: [close('See you at the inn.')],
  };
}

/** Mira back at the inn. */
export function miraConversation(): Conversation {
  return {
    lines: [
      mira(
        'There you are! I have had three bowls of soup and slept in a dry bed. All thanks to you.',
      ),
      mira(
        'If you ever go near Gloomfen again, mind the mushrooms. But you know that better than I do.',
      ),
    ],
    choices: [close('Farewell.')],
  };
}
