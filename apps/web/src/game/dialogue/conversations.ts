import {
  COMPANION,
  enemyState,
  isEnemyStanding,
  isWounded,
  questStatus,
  type GameEvent,
  type GameState,
  type RestPlace,
} from '@tiny-realms/engine';
import { texts } from '../../i18n/texts';
import type { ConversationId } from '../interactables';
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
  const { amulet: words, replies } = texts().conversations;
  switch (questStatus(state, AMULET.questId)) {
    case 'locked':
    case 'available':
      return {
        lines: ranger(words.offer),
        choices: [
          ...offer(state, words.accept, { type: 'accept_quest', ...AMULET }),
          close(replies.maybeLater),
        ],
      };
    case 'active':
      return { lines: ranger(words.active), choices: [close(replies.onMyWay)] };
    case 'ready_to_turn_in':
      return {
        lines: ranger(words.ready),
        choices: [
          ...offer(state, words.turnIn, { type: 'turn_in_quest', ...AMULET }),
          close(replies.notYet),
        ],
      };
    case 'completed':
      return {
        lines: [
          ...ranger(words.completed),
          ...(isBridgeOpen(state) ? ranger(words.bridgeNews) : []),
        ],
        choices: [close(replies.farewell)],
      };
  }
}

function goblinConversation(state: GameState): Conversation {
  const { goblin: words, replies } = texts().conversations;
  const { disposition, items } = enemyState(state, 'goblin');
  if (!isEnemyStanding(state, 'goblin')) {
    return { lines: narrator(words.down), choices: [close(replies.walkAway)] };
  }
  const confront = [
    ...offer(state, words.persuade, {
      type: 'attempt_approach',
      approachId: 'persuade_goblin',
      ...AMULET,
    }),
    ...offer(state, words.steal, {
      type: 'attempt_approach',
      approachId: 'steal_amulet',
      ...AMULET,
    }),
    ...offer(state, words.attack, { type: 'start_combat', encounterId: 'goblin' }),
  ];
  if (!items.includes('ranger_amulet')) {
    // The amulet is gone, so all that is left of `confront` is a fight.
    return {
      lines: goblin(words.robbed[disposition]),
      choices: [...confront, close(replies.walkAway)],
    };
  }
  if (disposition === 'hostile') {
    return { lines: goblin(words.hostile), choices: [...confront, close(replies.backAway)] };
  }
  return { lines: goblin(words.greeting), choices: [...confront, close(replies.walkAway)] };
}

function chestConversation(state: GameState): Conversation {
  const { chest: words, replies } = texts().conversations;
  if (state.chest.opened) {
    return { lines: narrator(words.opened), choices: [close(replies.walkAway)] };
  }
  return {
    lines: narrator(words.closed),
    choices: [...offer(state, words.open, { type: 'open_chest' }), close(words.leave)],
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
  const { inn: words, replies } = texts().conversations;
  const { lines: news, choices } = innkeeperNews(state);
  const farewell = close(replies.farewell);
  if (!restHelps(state, 'inn')) {
    return { lines: [...innkeeper(words.rested), ...news], choices: [...choices, farewell] };
  }
  const room = offer(state, words.take, { type: 'rest', place: 'inn' });
  return {
    lines: [
      ...innkeeper(words.welcome),
      ...news,
      ...innkeeper(room.length > 0 ? words.bed : words.tooDear),
    ],
    choices: [...choices, ...room, farewell],
  };
}

function campfireConversation(state: GameState): Conversation {
  const words = texts().conversations.camp;
  if (!restHelps(state, 'camp')) {
    return { lines: narrator(words.rested), choices: [close(words.getUp)] };
  }
  return {
    lines: narrator(words.tired),
    choices: [...offer(state, words.rest, { type: 'rest', place: 'camp' }), close(words.notNow)],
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
