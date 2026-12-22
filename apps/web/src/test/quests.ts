import {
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

export const AMULET_FOUND: Partial<QuestState> = {
  status: 'ready_to_turn_in',
  progress: { amulet: 1 },
  approach: 'persuade_goblin',
};
