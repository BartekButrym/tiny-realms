import {
  REST_COST,
  actionCheck,
  enemyState,
  isActionAllowed,
  isEnemyStanding,
  isWounded,
  questStatus,
  type GameAction,
  type GameState,
  type RestPlace,
} from '@tiny-realms/engine';
import type { InteractableId, VillagerId } from '../interactables';
import { ABILITY_NAMES, coinsLabel } from '../text/labels';
import type { DialogueChoice, DialogueLine, DialogueScript } from './dialogue';

/**
 * Static conversations that follow the game state (Stage 3 scripts, extended with replies).
 * They never change the state themselves: a reply names an engine action, and the store asks
 * the engine to apply it. Replies the rules would refuse right now are not offered.
 *
 * They are also the offline fallback for the AI Game Master: whatever the AI does later, the
 * quest can be finished with these.
 */
export type Conversation = {
  readonly lines: DialogueScript;
  readonly choices: readonly DialogueChoice[];
};

const close = (label: string): DialogueChoice => ({ label, effect: { type: 'close' } });

/**
 * "Try to persuade the goblin (Charisma, DC 12)": checks show their ability and DC up front.
 * The numbers always come from the engine, also under labels written by the Game Master.
 */
export function actionLabel(label: string, action: GameAction): string {
  const check = actionCheck(action);
  return check ? `${label} (${ABILITY_NAMES[check.ability]}, DC ${check.difficultyClass})` : label;
}

function offer(state: GameState, label: string, action: GameAction): DialogueChoice[] {
  if (!isActionAllowed(state, action)) return [];
  return [{ label: actionLabel(label, action), effect: { type: 'action', action } }];
}

const ranger = (text: string): DialogueLine => ({ speaker: 'ranger', text });
const goblin = (text: string): DialogueLine => ({ speaker: 'goblin', text });
const narrator = (text: string): DialogueLine => ({ speaker: 'narrator', text });

const AMULET = { questId: 'lost_amulet' } as const;

function rangerConversation(state: GameState): Conversation {
  switch (questStatus(state, AMULET.questId)) {
    case 'locked':
    case 'available':
      return {
        lines: [
          ranger('Greetings, traveller. Few wander this deep into the forest.'),
          ranger(
            'On my last patrol I lost my family amulet. The last time I had it was by the old ruins, at the end of the path.',
          ),
          ranger('If you go that way, be careful. A goblin has been prowling there for days.'),
        ],
        choices: [
          ...offer(state, 'I will help you find the amulet.', { type: 'accept_quest', ...AMULET }),
          close('Maybe later.'),
        ],
      };
    case 'active':
      return {
        lines: [
          ranger(
            'Thank you, traveller. The amulet must be somewhere by the old ruins, at the end of the path. Watch out for the goblin.',
          ),
        ],
        choices: [close('I am on my way.')],
      };
    case 'ready_to_turn_in':
      return {
        lines: [ranger('Is that… my amulet? I cannot believe you found it!')],
        choices: [
          ...offer(state, 'Here is your amulet.', { type: 'turn_in_quest', ...AMULET }),
          close('Not just yet.'),
        ],
      };
    case 'completed':
      return {
        lines: [
          ranger(
            'Thank you once again. Take these coins, you have earned them. The forest feels brighter today.',
          ),
        ],
        choices: [close('Farewell.')],
      };
  }
}

function goblinConversation(state: GameState): Conversation {
  const { disposition, items } = enemyState(state, 'goblin');
  if (!isEnemyStanding(state, 'goblin')) {
    return {
      lines: [narrator('The goblin lies still among the stones of the ruins.')],
      choices: [close('Walk away.')],
    };
  }
  const confront = [
    ...offer(state, 'Try to persuade the goblin to give the amulet back.', {
      type: 'attempt_approach',
      approachId: 'persuade_goblin',
      ...AMULET,
    }),
    ...offer(state, 'Try to take the amulet unseen.', {
      type: 'attempt_approach',
      approachId: 'steal_amulet',
      ...AMULET,
    }),
    ...offer(state, 'Attack the goblin.', { type: 'start_combat', encounterId: 'goblin' }),
  ];
  if (!items.includes('ranger_amulet')) {
    const line =
      disposition === 'friendly'
        ? 'Take the shiny thing and leave me alone! These are my ruins!'
        : disposition === 'hostile'
          ? 'Grrr! Thief! Get out of my ruins!'
          : 'Hm? Something went missing… No, nothing. Go away!';
    // The amulet is gone, so all that is left of `confront` is a fight.
    return { lines: [goblin(line)], choices: [...confront, close('Walk away.')] };
  }
  if (disposition === 'hostile') {
    return {
      lines: [goblin('Grrr! You tried to trick me once already! Away, or I bite!')],
      choices: [...confront, close('Back away.')],
    };
  }
  return {
    lines: [
      goblin('Stop! These are my ruins. My stones, my treasures!'),
      goblin('Nothing here. Nothing shiny. Not at all!'),
    ],
    choices: [...confront, close('Walk away.')],
  };
}

function chestConversation(state: GameState): Conversation {
  if (state.chest.opened) {
    return {
      lines: [narrator('The old chest stands open. There is nothing more inside.')],
      choices: [close('Walk away.')],
    };
  }
  return {
    lines: [
      narrator('A wooden chest bound with iron. Moss covers the hinges, but the lid looks intact.'),
    ],
    choices: [...offer(state, 'Open the chest.', { type: 'open_chest' }), close('Leave it.')],
  };
}

/**
 * The people of Birchford and Mirror Lake. Their troubles become quests in a later stage; until
 * then they only talk about them and ask for nothing.
 */
const VILLAGER_LINES: Readonly<Record<VillagerId, readonly [string, ...string[]]>> = {
  elder: [
    'Welcome to Birchford, traveller. We do not see many new faces these days.',
    'The old stone bridge beyond the ruins has fallen into the river, and nobody has crossed to Greyridge since.',
    'My grandmother walked over it to be married. I hope to see it whole again one day.',
  ],
  innkeeper: [
    'Come in out of the wind! Well, up to the porch at least. I have just scrubbed the floors.',
    'It is quiet without Mira, our healer. She went to pick herbs in Gloomfen and is not back yet.',
    'I keep her room ready and a lamp in the window. She knows the fen better than anyone.',
  ],
  blacksmith: [
    'Mind the sparks. And the anvil. Mostly the anvil.',
    'All my iron came from the mine in Greyridge. Then, one night, the hammers up there went silent.',
    'I am down to old horseshoes now. Good thing nobody here is in a hurry.',
  ],
  fisherman: [
    'Shh. You will scare the fish. If there are any left to scare.',
    'It is the crabs. Big ones. They cut my nets and steal the bait right off the hook.',
    'Still, look at that water. There are worse places to catch nothing.',
  ],
};

function villagerConversation(id: VillagerId): Conversation {
  const [first, ...rest] = VILLAGER_LINES[id];
  const line = (text: string): DialogueLine => ({ speaker: id, text });
  return { lines: [line(first), ...rest.map(line)], choices: [close('Farewell.')] };
}

/** Whether a rest there would change anything: the HP, or where the hero wakes up. */
const restHelps = (state: GameState, place: RestPlace) =>
  isWounded(state.player.hp) || state.restPlace !== place;

function innkeeperConversation(state: GameState): Conversation {
  const { lines, choices } = villagerConversation('innkeeper');
  const innkeeper = (text: string): DialogueLine => ({ speaker: 'innkeeper', text });
  const [welcome, ...news] = lines;
  if (!restHelps(state, 'inn')) {
    return {
      lines: [innkeeper('Slept well? The bed is yours whenever you need it.'), ...news],
      choices,
    };
  }
  const price = coinsLabel(REST_COST.inn);
  const room = offer(state, `Take a bed for the night (${price}).`, { type: 'rest', place: 'inn' });
  const bed =
    room.length > 0
      ? `A warm bed is ${price}, if you need one. You look like you do.`
      : `A warm bed is ${price}. Come back when you have them; the porch is free.`;
  return { lines: [welcome, ...news, innkeeper(bed)], choices: [...room, ...choices] };
}

function campfireConversation(state: GameState): Conversation {
  if (!restHelps(state, 'camp')) {
    return {
      lines: [narrator('The fire is warm and you are rested. If you fall, you will wake up here.')],
      choices: [close('Get up.')],
    };
  }
  return {
    lines: [narrator('The campfire crackles. A rest here would heal you, and it costs nothing.')],
    choices: [
      ...offer(state, 'Rest by the fire.', { type: 'rest', place: 'camp' }),
      close('Not now.'),
    ],
  };
}

/**
 * The conversation with an object in the current state. A fight is not a conversation: the
 * combat panel takes over while it lasts, and no conversation can be opened meanwhile.
 */
export function conversationFor(objectId: InteractableId, state: GameState): Conversation {
  switch (objectId) {
    case 'ranger':
      return rangerConversation(state);
    case 'goblin':
      return goblinConversation(state);
    case 'camp_chest':
      return chestConversation(state);
    case 'campfire':
      return campfireConversation(state);
    case 'innkeeper':
      return innkeeperConversation(state);
    case 'elder':
    case 'blacksmith':
    case 'fisherman':
      return villagerConversation(objectId);
  }
}
