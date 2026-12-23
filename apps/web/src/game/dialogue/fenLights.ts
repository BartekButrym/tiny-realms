import {
  GHOST_AT_REST,
  hasItem,
  isCompanionFollowing,
  questState,
  type GameState,
} from '@tiny-realms/engine';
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

/** What Mira says once the ghost is gone, by how that came about. */
const READY_LINES: Readonly<Record<string, string>> = {
  comfort_ghost: 'You talked to it? All these years, and nobody had ever just listened.',
  bury_medallion: 'So that was all it wanted: its medallion, and its name. You have a good heart.',
  fight_ghost: 'You fought it? Well. It is quiet there now. I will plant something on the grave.',
};

/** The same while she is with the hero: she may have been there, or have joined only afterwards. */
const READY_LINES_BESIDE: Readonly<Record<string, string>> = {
  comfort_ghost: 'Somebody had to listen to it. All these years, and nobody ever did.',
  bury_medallion: 'So that was all it wanted: its medallion, and its name. You have a good heart.',
  fight_ghost: 'I wish there had been another way. I will plant something on the grave.',
};

/** Asks her along, or sends her to the inn. */
const company = (state: GameState) => [...askToJoin(state), ...askToWait(state)];

/** Mira with her quest: back at the inn, or beside the hero. */
export function miraConversation(state: GameState): Conversation {
  const { status, approach } = quest(state);
  const beside = isCompanionFollowing(state);
  const greeting = mira(
    beside
      ? 'You know, walking with you beats sitting on that island. There is something I wanted to ask you.'
      : 'There you are! I have had three bowls of soup and slept in a dry bed.',
  );
  const accept = { type: 'accept_quest', ...LIGHTS } as const;
  switch (status) {
    case 'locked':
    case 'available':
      if (isAtRest(state)) {
        return {
          lines: [
            greeting,
            mira('It was about the lights over the old graveyard. But they are gone!'),
          ],
          choices: [
            ...offer(state, 'There was a ghost. It is at rest now.', accept),
            ...company(state),
            close('Maybe later.'),
          ],
        };
      }
      return {
        lines: [
          greeting,
          mira(
            'One thing will not let me go. Every night on that island I saw a light wander over the old graveyard.',
          ),
          mira(
            `And I heard somebody weep. Whoever it is, they need help. ${beside ? 'Shall we' : 'Would you'} go and look?`,
          ),
        ],
        choices: [
          ...offer(state, 'I will look into the lights.', accept),
          ...company(state),
          close('Maybe later.'),
        ],
      };
    case 'active':
      return {
        lines: [
          mira('The graveyard lies in the west of Gloomfen. Follow the path, and then the light.'),
          mira(
            hasMedallion(state)
              ? 'A medallion? Those were buried with their owners. Somebody must be missing it.'
              : 'The dead who find no rest have mostly lost something. Ask before you draw your sword.',
          ),
        ],
        choices: [...company(state), close(beside ? 'Let us go.' : 'I am on my way.')],
      };
    case 'ready_to_turn_in':
      return {
        lines: [
          mira(
            beside
              ? 'Do you feel it? The fen is quiet. No light, and nobody weeping.'
              : 'No light last night! I sat at the window until morning. Was that you?',
          ),
          mira(
            (beside ? READY_LINES_BESIDE : READY_LINES)[approach ?? ''] ??
              'Whatever you did, it worked.',
          ),
        ],
        choices: [
          ...offer(state, 'The ghost is at rest.', { type: 'turn_in_quest', ...LIGHTS }),
          ...company(state),
          close('Not just yet.'),
        ],
      };
    case 'completed':
      return {
        lines: [
          mira('The nights are dark again, as nights should be. I have never slept better.'),
          mira(
            beside
              ? 'If you get hurt, tell me. I am right behind you.'
              : 'If you get hurt out there, you know where to find me.',
          ),
        ],
        choices: [...company(state), close(beside ? 'Let us go on.' : 'Farewell.')],
      };
  }
}

const REST_LINES: Readonly<Record<string, DialogueScript>> = {
  comfort_ghost: [
    ghost('You… you stayed. You listened. I had forgotten how that feels.'),
    narrator(
      'The light grows warm. The ghost drifts to its grave, slowly, like somebody going home.',
    ),
  ],
  bury_medallion: [
    narrator(
      'You press the medallion into the soft earth. For a moment you can read the name on the cross.',
    ),
    ghost('Mine. My name… I remember. Thank you, stranger. I can sleep now.'),
  ],
};

/** What is said right after the ghost has found its rest, at the ghost or at the grave. */
function restConversation(state: GameState): Conversation {
  return {
    lines: REST_LINES[quest(state).approach ?? ''] ?? [narrator('The graveyard is quiet.')],
    choices: [close('Rest well.')],
  };
}

/** The ghost over the graves. Before Mira is back at the inn it has no eyes for the living. */
export function ghostConversation(state: GameState): Conversation {
  if (isAtRest(state)) return restConversation(state);
  if (quest(state).status === 'locked') {
    return {
      lines: [
        narrator('A pale shape drifts over the graves and weeps. It looks right through you.'),
        narrator('Whatever it is waiting for, you cannot help it yet.'),
      ],
      choices: [close('Leave it alone.')],
    };
  }
  const medallion = hasMedallion(state)
    ? ghost('You carry it! My medallion! Lay it into my grave, by the cross at the broken wall…')
    : ghost(
        'My medallion… I lost it south of here, where the long pool ends. Without it I cannot find my name.',
      );
  const lines: DialogueScript = isClosed(state, LIGHTS.questId, 'comfort_ghost')
    ? [ghost('Words… only words. They blow through me like the wind.'), medallion]
    : [
        narrator('A pale shape drifts over the graves and weeps. Slowly it turns to you.'),
        ghost('Cold… so cold. Is somebody there? Nobody ever answers me.'),
        medallion,
      ];
  const comfort = offer(state, 'Stay with the ghost and comfort it.', {
    type: 'attempt_approach',
    approachId: 'comfort_ghost',
    ...LIGHTS,
  });
  const advice =
    comfort.length > 0 && isCompanionFollowing(state)
      ? [mira('It is only lonely. Talk to it. I will hold the lantern, and your hand if need be.')]
      : [];
  return {
    lines: [...lines, ...advice],
    choices: [
      ...comfort,
      ...offer(state, 'Attack the ghost.', { type: 'start_combat', encounterId: 'fen_ghost' }),
      close('Back away.'),
    ],
  };
}

/** The cross by the broken wall. */
export function ghostGraveConversation(state: GameState): Conversation {
  if (isAtRest(state)) return restConversation(state);
  const bury = offer(state, 'Bury the medallion.', {
    type: 'attempt_approach',
    approachId: 'bury_medallion',
    ...LIGHTS,
  });
  return {
    lines: [
      narrator('A stone cross by the broken wall. The name on it has worn away.'),
      narrator(
        bury.length > 0
          ? 'A round hollow is cut into the stone. It is just the size of the medallion.'
          : 'A round hollow is cut into the stone, as if something belonged there.',
      ),
    ],
    choices: [...bury, close('Step back.')],
  };
}
