import {
  COMPANION,
  REST_COST,
  enemyState,
  isEnemyStanding,
  isWounded,
  questStatus,
  type GameEvent,
  type GameState,
  type RestPlace,
} from '@tiny-realms/engine';
import type { ConversationId } from '../interactables';
import { coinsLabel } from '../text/labels';
import { brokenBridgeConversation, elderConversation } from './brokenBridge';
import { close, isBridgeOpen, narrator, offer, says, type Conversation } from './conversation';
import { crabsConversation, fishermanConversation } from './crabTrouble';
import { ghostConversation, ghostGraveConversation, miraConversation } from './fenLights';
import { miraJoinsConversation, miraLeavesConversation } from './mira';
import {
  fallenTrunkConversation,
  innkeeperNews,
  islandMushroomsConversation,
  trappedMiraConversation,
} from './lostHealer';
import { blacksmithConversation, cyclopsConversation, mineShaftConversation } from './silentMine';

/**
 * Static conversations that follow the game state (Stage 3 scripts, extended with replies).
 * They never change the state themselves: a reply names an engine action, and the store asks
 * the engine to apply it. Replies the rules would refuse right now are not offered.
 *
 * They are also the offline fallback for the AI Game Master: whatever the AI does later, the
 * quests can be finished with these. Those of the later quests have a file each.
 */
const ranger = says('ranger');
const goblin = says('goblin');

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
          ...(isBridgeOpen(state)
            ? [ranger('And the old bridge is mended, they say. I can patrol the far bank again.')]
            : []),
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

/** The same for Mira, wherever she is: her HP and her healing attempts. */
const isMiraTired = ({ companion }: GameState) =>
  isWounded(companion.hp) || companion.healingAttempts < COMPANION.healingAttempts;

/** Whether a rest there would change anything: the HP, what Mira can do, or where the hero wakes up. */
const restHelps = (state: GameState, place: RestPlace) =>
  isWounded(state.player.hp) || isMiraTired(state) || state.restPlace !== place;

function innkeeperConversation(state: GameState): Conversation {
  const innkeeper = says('innkeeper');
  const { lines: news, choices } = innkeeperNews(state);
  const farewell = close('Farewell.');
  if (!restHelps(state, 'inn')) {
    return {
      lines: [innkeeper('Slept well? The bed is yours whenever you need it.'), ...news],
      choices: [...choices, farewell],
    };
  }
  const price = coinsLabel(REST_COST.inn);
  const room = offer(state, `Take a bed for the night (${price}).`, { type: 'rest', place: 'inn' });
  const bed =
    room.length > 0
      ? `A warm bed is ${price}, if you need one. You look like you do.`
      : `A warm bed is ${price}. Come back when you have them; the porch is free.`;
  return {
    lines: [
      innkeeper(
        'Come in out of the wind! Well, up to the porch at least. I have just scrubbed the floors.',
      ),
      ...news,
      innkeeper(bed),
    ],
    choices: [...choices, ...room, farewell],
  };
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

/** What is said right after an action that calls for words of its own, instead of the usual ones. */
export function conversationAfter(events: readonly GameEvent[]): Conversation | null {
  if (events.some(({ type }) => type === 'companion_joined')) return miraJoinsConversation();
  return events.some(({ type }) => type === 'companion_left') ? miraLeavesConversation() : null;
}

/**
 * The conversation with an object in the current state. A fight is not a conversation: the
 * combat panel takes over while it lasts, and no conversation can be opened meanwhile.
 */
export function conversationFor(objectId: ConversationId, state: GameState): Conversation {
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
      return elderConversation(state);
    case 'broken_bridge':
      return brokenBridgeConversation(state);
    case 'fisherman':
      return fishermanConversation(state);
    case 'pier_crabs':
      return crabsConversation(state);
    case 'island_mushrooms':
      return islandMushroomsConversation(state);
    case 'fallen_trunk':
      return fallenTrunkConversation(state);
    case 'mira_trapped':
      return trappedMiraConversation(state);
    case 'mira':
      return miraConversation(state);
    case 'fen_ghost':
      return ghostConversation(state);
    case 'ghost_grave':
      return ghostGraveConversation(state);
    case 'silent_mine':
      return cyclopsConversation(state);
    case 'mine_shaft':
      return mineShaftConversation(state);
    case 'blacksmith':
      return blacksmithConversation(state);
  }
}
