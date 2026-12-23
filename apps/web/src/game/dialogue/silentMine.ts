import { MINE_FREE, questState, type GameState } from '@tiny-realms/engine';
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

const READY_LINES: Readonly<Record<string, string>> = {
  collapse_shaft: 'The whole ridge shook! My anvil jumped a foot. Was that you?',
  treat_wound:
    'It was hurt? All those weeks we were afraid of a giant with a sore leg… and nobody thought to ask.',
  fight_cyclops:
    'Look at those dents in your armour. Whatever was up there hit hard. But you hit harder!',
};

export function blacksmithConversation(state: GameState): Conversation {
  const { status, approach } = quest(state);
  const accept = { type: 'accept_quest', ...MINE } as const;
  switch (status) {
    case 'locked':
      return {
        lines: [
          blacksmith('Mind the sparks. And the anvil. Mostly the anvil.'),
          blacksmith(
            'All my iron came from the mine in Greyridge. Then, one night, the hammers up there went silent.',
          ),
          blacksmith(
            isBridgeOpen(state)
              ? 'Now the bridge is mended, and still no cart comes down from the ridge. I do not like it.'
              : 'I am down to old horseshoes now. Good thing nobody here is in a hurry.',
          ),
        ],
        choices: [close('Farewell.')],
      };
    case 'available':
      if (isFree(state)) {
        return {
          lines: [
            blacksmith('The bridge is mended, and last night I heard a hammer up on the ridge!'),
            blacksmith('Somebody must have cleared the mine. Do you know anything about that?'),
          ],
          choices: [...offer(state, 'It was me. The mine is free.', accept), close('Maybe later.')],
        };
      }
      return {
        lines: [
          blacksmith('The bridge is mended, and still no cart comes down from Greyridge.'),
          blacksmith(
            'The miners who came back speak of a giant with one eye, down at the end of the mine. Not one of them will go near it.',
          ),
          blacksmith(
            'No mine, no iron. Would you go? But rest first, and come back in one piece. This is no work for a beginner.',
          ),
        ],
        choices: [
          ...offer(state, 'I will see what is in the mine.', accept),
          close('Maybe later.'),
        ],
      };
    case 'active':
      return {
        lines: [
          blacksmith(
            'Over the bridge, up the canyon, and along the rails to the very end. That is where they saw the giant.',
          ),
          blacksmith(
            isClosed(state, MINE.questId, 'collapse_shaft')
              ? 'So the old shaft would not come down for you? Then it will have to be the sword.'
              : 'There is an old shaft back there, with props as rotten as my first cart. One good kick would bring it down.',
          ),
        ],
        choices: [close('I am on my way.')],
      };
    case 'ready_to_turn_in':
      return {
        lines: [
          blacksmith(READY_LINES[approach ?? ''] ?? 'You are back! And in one piece!'),
          blacksmith('Tell me it is over. Tell me I can light the big forge again.'),
        ],
        choices: [
          ...offer(state, 'It is over. The mine is free.', { type: 'turn_in_quest', ...MINE }),
          close('Give me a moment.'),
        ],
      };
    case 'completed':
      return {
        lines: [
          blacksmith(
            'Do you hear that? Hammers! Up on the ridge, all day long. The finest music there is.',
          ),
          blacksmith(
            'The first cart of iron came over your bridge this morning. Birchford owes you, my friend.',
          ),
        ],
        choices: [close('Farewell.')],
      };
  }
}

/** What is told once the monsters are gone, by how that came about. */
const FREED_LINES: Readonly<Record<string, DialogueScript>> = {
  collapse_shaft: [
    narrator(
      'The prop gives way, and the mountain groans. The cyclops howls, grabs its skulls and flees down the shaft, before the roof comes down behind it.',
    ),
  ],
  treat_wound: [
    narrator(
      'Mira walks up to the giant, very slowly, talking all the while. With one jerk she pulls the pick out of its leg.',
    ),
    narrator(
      'The cyclops roars. Then it looks at the clean bandage, and at her. It whistles for its skulls and climbs down the shaft, back to where it came from.',
    ),
    mira('There. Keep it dry for a week! …Do you think it heard me?'),
  ],
};

/** What is said right after the monsters have left. */
function freedConversation(state: GameState): Conversation {
  return {
    lines: [
      ...(FREED_LINES[quest(state).approach ?? ''] ?? [
        narrator('Nothing moves at the end of the mine any more.'),
      ]),
      narrator('The dust settles. For the first time in weeks, the mine is only a mine.'),
    ],
    choices: [close('Catch your breath.')],
  };
}

/** The cyclops and its skulls at the end of the rails. */
export function cyclopsConversation(state: GameState): Conversation {
  if (isFree(state)) return freedConversation(state);
  const treat = offer(state, 'Let Mira treat its wound.', {
    type: 'attempt_approach',
    approachId: 'treat_wound',
    ...MINE,
  });
  return {
    lines: [
      narrator(
        'A cyclops, as tall as the props of the mine. It drags one leg, and a broken pick sticks out of it.',
      ),
      narrator(
        isClosed(state, MINE.questId, 'collapse_shaft')
          ? 'It has pushed its back against the wall. You will not get past it to the shaft again.'
          : 'Two skulls circle around it. Behind them an old shaft yawns, held up by rotten props.',
      ),
      ...(treat.length > 0
        ? [mira('Wait! It is not angry, it is in pain. Look at that leg. Let me go to it.')]
        : []),
    ],
    choices: [
      ...treat,
      ...offer(state, 'Attack the cyclops.', { type: 'start_combat', encounterId: 'silent_mine' }),
      close('Back away.'),
    ],
  };
}

/** The shaft behind them. */
export function mineShaftConversation(state: GameState): Conversation {
  if (isFree(state)) return freedConversation(state);
  if (isClosed(state, MINE.questId, 'collapse_shaft')) {
    return {
      lines: [
        narrator('The prop you cracked has wedged itself tight. The shaft will not come down.'),
      ],
      choices: [close('Step back.')],
    };
  }
  return {
    lines: [
      narrator(
        'The monsters came up this shaft. Its props are rotten, and one of them is cracked right through.',
      ),
      narrator(
        'One kick in the right place, and all of it comes down. But the cyclops is only a few steps away.',
      ),
    ],
    choices: [
      ...offer(state, 'Kick out the cracked prop, quick and quiet.', {
        type: 'attempt_approach',
        approachId: 'collapse_shaft',
        ...MINE,
      }),
      close('Step back.'),
    ],
  };
}
