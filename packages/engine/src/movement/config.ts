import type { MovementConfig } from './types';

/**
 * Player movement tuning. This is the single place to change how fast the hero walks and
 * sprints: the animation playback speeds in the renderer are derived from it.
 */
export const PLAYER_MOVEMENT: MovementConfig = {
  speed: 2.2,
  sprintFactor: 1.6,
  radius: 0.3,
};
