import {
  QUESTS,
  enemyState,
  questDefinition,
  questState,
  questStatus,
  type GameState,
  type QuestDefinition,
} from '@tiny-realms/engine';
import {
  GM_ITEM_IDS,
  GM_QUEST_IDS,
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
  mira: ['lost_healer', 'fen_lights', 'silent_mine'],
};

/** What she also speaks of while the hero is at it, as she comes along. */
const MIRA_WHILE_OPEN: readonly GameMasterQuestId[] = [
  'lost_amulet',
  'broken_bridge',
  'crab_trouble',
];

/** Whoever stands in front of them knows of their quest, also before anybody has asked for help. */
const IN_PERSON: Readonly<Partial<Record<GameMasterNpcId, GameMasterQuestId>>> = {
  ghost: 'fen_lights',
  mira: 'lost_healer',
};

function questsOf(state: GameState, npcId: GameMasterNpcId): readonly GameMasterQuestId[] {
  if (npcId !== 'mira') return NPC_QUESTS[npcId];
  const isOpen = (id: GameMasterQuestId) =>
    ['active', 'ready_to_turn_in'].includes(questStatus(state, id));
  return [...NPC_QUESTS.mira, ...MIRA_WHILE_OPEN.filter(isOpen)];
}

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
  /** A quest to include as well, if the hero knows of it. */
  also?: string,
): Omit<GameMasterContext, 'availableActions'> {
  const { player, companion } = state;
  const wanted = GM_QUEST_IDS.filter((id) => id === also);
  const ids = [...new Set([...questsOf(state, npcId), ...wanted])];
  const quests = ids.flatMap((id) => questFact(state, npcId, id) ?? []);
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
