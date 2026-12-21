import { create } from 'zustand';
import {
  PLAYER_MOVEMENT,
  createActorMovement,
  stepMovement,
  type ActorMovement,
  type Vec2,
} from '@tiny-realms/engine';
import { FOREST_COLLISION_MAP, PLAYER_SPAWN, PLAYER_SPAWN_FACING } from '../game/forestMap';

type GameStoreState = {
  readonly player: ActorMovement;
  /** Advances the hero by one frame; the engine decides where it ends up. */
  readonly movePlayer: (direction: Vec2, deltaSeconds: number) => void;
};

/**
 * Store adapter for game state. It only keeps what the engine returns: components dispatch
 * intents (a direction and a frame time) and never write positions themselves.
 *
 * The player changes every frame while walking, so render code reads it with
 * `useGameStore.getState()` inside `useFrame` instead of subscribing, to avoid a React
 * render per frame.
 */
export const useGameStore = create<GameStoreState>()((set, get) => ({
  player: createActorMovement(PLAYER_SPAWN, PLAYER_SPAWN_FACING),
  movePlayer: (direction, deltaSeconds) => {
    const current = get().player;
    const next = stepMovement(
      current,
      direction,
      deltaSeconds,
      FOREST_COLLISION_MAP,
      PLAYER_MOVEMENT,
    );
    if (next !== current) set({ player: next });
  },
}));
