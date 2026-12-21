import type { MovementConfig } from './types';

/**
 * Player movement tuning. This is the single place to change how fast the hero walks:
 * the walk animation playback speed in the renderer is derived from `speed`.
 */
export const PLAYER_MOVEMENT: MovementConfig = {
  speed: 2.2,
  radius: 0.3,
};
