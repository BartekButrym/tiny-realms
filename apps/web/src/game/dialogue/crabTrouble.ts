import { questState, type GameState } from '@tiny-realms/engine';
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

/** What the fisherman says once the crabs are gone, by how that came about. */
const READY_LINES: Readonly<Record<string, string>> = {
  lure_crabs:
    'I saw it from here! They trotted after that bait like two puppies, straight into the deep.',
  fight_crabs: 'I heard the clatter all the way out here. Those two will not steal bait again.',
};

export function fishermanConversation(state: GameState): Conversation {
  const { status, approach } = questState(state, CRABS.questId);
  const accept = { type: 'accept_quest', ...CRABS } as const;
  const news = isBridgeOpen(state)
    ? [
        fisherman(
          'They mended the bridge, I hear. All that hammering upstream. The fish heard it too.',
        ),
      ]
    : [];
  switch (status) {
    case 'locked':
    case 'available':
      if (approach !== null) {
        return {
          lines: [
            fisherman('Shh. Listen. No snapping! The crabs at my crates are gone.'),
            fisherman(READY_LINES[approach] ?? 'Somebody has chased them off.'),
            fisherman('That was you? Then I owe you something.'),
            ...news,
          ],
          choices: [...offer(state, 'It was me.', accept), close('Maybe later.')],
        };
      }
      return {
        lines: [
          fisherman('Shh. You will scare the fish. If there are any left to scare.'),
          fisherman(
            'It is the crabs. Two big ones, over at my crates on the shore. They eat my bait, and without bait there is no fish.',
          ),
          fisherman(
            'A quick hand could lead them back into the lake with a bit of that bait. Or you give them a good whack.',
          ),
          ...news,
        ],
        choices: [...offer(state, 'I will get rid of the crabs.', accept), close('Maybe later.')],
      };
    case 'active':
      return {
        lines: [
          fisherman(
            isClosed(state, CRABS.questId, 'lure_crabs')
              ? 'So they liked your fingers better than the bait? It will have to be the whack, then.'
              : 'They are still there. I can hear them chewing. Take some bait from the crates, or take a weapon.',
          ),
          fisherman('My crates are on the shore, just right of the pier.'),
        ],
        choices: [close('I am on it.')],
      };
    case 'ready_to_turn_in':
      return {
        lines: [fisherman(READY_LINES[approach ?? ''] ?? 'The crabs are gone!')],
        choices: [
          ...offer(state, 'Your bait is safe now.', { type: 'turn_in_quest', ...CRABS }),
          close('Not just yet.'),
        ],
      };
    case 'completed':
      return {
        lines: [
          fisherman(
            'Shh. Three bites since this morning. Three! I had forgotten what it feels like.',
          ),
          ...news,
        ],
        choices: [close('Farewell.')],
      };
  }
}

/** The crabs while they are there, and the moment they leave. */
export function crabsConversation(state: GameState): Conversation {
  if (questState(state, CRABS.questId).approach !== null) {
    return {
      lines: [
        narrator(
          'You toss the bait further and further out. The crabs scuttle after it, into the lake and out of sight.',
        ),
      ],
      choices: [close('Wipe your hands.')],
    };
  }
  return {
    lines: [
      narrator(
        isClosed(state, CRABS.questId, 'lure_crabs')
          ? 'The crabs click their claws at you. They will not fall for the bait any more.'
          : 'Two crabs, each as big as a shield, are plundering the crates of bait. They have not noticed you.',
      ),
    ],
    choices: [
      ...offer(state, 'Lure them into the lake with some bait.', {
        type: 'attempt_approach',
        approachId: 'lure_crabs',
        ...CRABS,
      }),
      ...offer(state, 'Attack the crabs.', { type: 'start_combat', encounterId: 'pier_crabs' }),
      close('Back away.'),
    ],
  };
}
