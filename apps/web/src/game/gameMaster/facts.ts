import {
  QUESTS,
  enemyState,
  questDefinition,
  questState,
  type GameState,
  type QuestDefinition,
} from '@tiny-realms/engine';
import {
  GM_ITEM_IDS,
  GM_WORLD_FLAGS,
  type GameMasterContext,
  type GameMasterItemId,
  type GameMasterNpcId,
  type GameMasterQuestId,
  type GameMasterWorldFlag,
  type QuestFact,
} from '@tiny-realms/shared';

/**
 * The facts the Game Master gets about the world (docs/EXPANSION.md, section 14): not the journal, only
 * the quests the hero has heard of and the character has something to say about, and the flags those
 * quests have set.
 */

/** The quests each character may speak of: its own, and what its neighbours would talk about. */
const NPC_QUESTS: Readonly<Record<GameMasterNpcId, readonly GameMasterQuestId[]>> = {
  ranger: ['lost_amulet', 'broken_bridge', 'silent_mine'],
  goblin: ['lost_amulet'],
  elder: ['broken_bridge', 'silent_mine', 'lost_healer'],
  innkeeper: ['lost_healer', 'broken_bridge', 'silent_mine'],
  blacksmith: ['silent_mine', 'broken_bridge'],
  fisherman: ['crab_trouble', 'broken_bridge'],
  ghost: ['fen_lights'],
};

/** Whoever stands in front of the ghost knows of it, also before anybody has asked for help. */
const IN_PERSON: Readonly<Partial<Record<GameMasterNpcId, GameMasterQuestId>>> = {
  ghost: 'fen_lights',
};

function questFact(
  state: GameState,
  npcId: GameMasterNpcId,
  questId: GameMasterQuestId,
): QuestFact | null {
  const { status, known, approach, closed } = questState(state, questId);
  if (status === 'locked' || !(known || IN_PERSON[npcId] === questId)) return null;
  // The contract checks the ids of the approaches before the request leaves.
  return { questId, status, approach, closed } as QuestFact;
}

/** Every flag a quest can set, by an approach or on completion. */
function flagsOf({ approaches, setsFlags }: QuestDefinition): readonly string[] {
  const effects = approaches.flatMap(({ onSuccess }) => onSuccess);
  return [...setsFlags, ...effects.flatMap((e) => (e.type === 'set_flag' ? [e.flag] : []))];
}

const ITEM_IDS: ReadonlySet<string> = new Set(GM_ITEM_IDS);
const isContractItem = (id: string): id is GameMasterItemId => ITEM_IDS.has(id);

export function gameMasterFacts(
  state: GameState,
  npcId: GameMasterNpcId,
): Omit<GameMasterContext, 'availableActions'> {
  const { player, companion } = state;
  const quests = NPC_QUESTS[npcId].flatMap((id) => questFact(state, npcId, id) ?? []);
  const theirs = new Set(quests.flatMap((q) => flagsOf(questDefinition(QUESTS, q.questId))));
  const isTold = (flag: GameMasterWorldFlag) => theirs.has(flag) && state.flags.includes(flag);
  return {
    quests,
    flags: GM_WORLD_FLAGS.filter(isTold),
    hero: {
      hp: player.hp,
      coins: player.coins,
      items: player.inventory.flatMap(({ id, quantity }) =>
        isContractItem(id) ? [{ itemId: id, quantity }] : [],
      ),
    },
    companion: companion.status,
    disposition: npcId === 'goblin' ? enemyState(state, 'goblin').disposition : null,
  };
}
