import {
  BRIDGE_OPEN,
  MINE_FREE,
  createInitialGameState,
  questState,
  type GameState,
  type QuestState,
  type WorldFlag,
} from '@tiny-realms/engine';

/** The game with the lost amulet quest somewhere else, without playing up to there. */
export function withAmuletQuest(state: GameState, patch: Partial<QuestState>): GameState {
  const lost_amulet = { ...questState(state, 'lost_amulet'), ...patch };
  return { ...state, quests: { ...state.quests, lost_amulet } };
}

/** A new adventure in a world where quests have already set these flags. */
export function withFlags(...flags: WorldFlag[]): GameState {
  return { ...createInitialGameState(), flags };
}

/** The mine is free, and only the blacksmith does not know yet: one talk before the ending. */
export function beforeTheEnding(state: GameState = createInitialGameState()): GameState {
  const quest = (id: string, patch: Partial<QuestState>) => ({
    ...questState(state, id),
    ...patch,
  });
  return {
    ...state,
    flags: [BRIDGE_OPEN, MINE_FREE],
    quests: {
      ...state.quests,
      broken_bridge: quest('broken_bridge', { status: 'completed', progress: { mend: 1 } }),
      silent_mine: quest('silent_mine', {
        status: 'ready_to_turn_in',
        known: true,
        progress: { free_mine: 1 },
        approach: 'collapse_shaft',
      }),
    },
  };
}

export const AMULET_FOUND: Partial<QuestState> = {
  status: 'ready_to_turn_in',
  progress: { amulet: 1 },
  approach: 'persuade_goblin',
};
