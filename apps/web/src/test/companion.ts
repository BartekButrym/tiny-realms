import {
  LEVEL_XP,
  MIRA_FREE,
  companionAtLevel,
  createInitialGameState,
  gainXp,
  questState,
  type CompanionState,
  type GameState,
} from '@tiny-realms/engine';
import { withEnemyHp } from './enemies';

/** Mira is back at the inn: her quest is completed, and nobody guards her island any more. */
export function withMiraRescued(
  state: GameState = createInitialGameState(),
  patch: Partial<CompanionState> = {},
): GameState {
  const player = state.player.level > 1 ? state.player : gainXp(state.player, LEVEL_XP[1] ?? 0);
  const lost_healer = {
    ...questState(state, 'lost_healer'),
    status: 'completed' as const,
    known: true,
    progress: { free_mira: 1 },
    approach: 'fight_mushrooms',
  };
  const fen_lights = { ...questState(state, 'fen_lights'), status: 'available' as const };
  const rescued = {
    ...state,
    player,
    flags: [...state.flags, MIRA_FREE],
    quests: { ...state.quests, lost_healer, fen_lights },
    companion: {
      ...companionAtLevel(state.companion, player.level),
      status: 'available' as const,
      ...patch,
    },
  };
  return withEnemyHp(withEnemyHp(rescued, 'island_mushroom_1', 0), 'island_mushroom_2', 0);
}

/** The same with her at the hero's side. */
export function withMiraFollowing(
  state?: GameState,
  patch: Partial<CompanionState> = {},
): GameState {
  return withMiraRescued(state, { status: 'following', ...patch });
}
