import {
  interactableObstacles,
  type Bounds,
  type CollisionMap,
  type Vec2,
} from '@tiny-realms/engine';
import { NATURE_MODELS } from '../scene/assets/natureModels';
import { FOREST_INTERACTABLES } from './interactables';
import { createForestObstacles } from '../scene/forest/colliders';
import { PLAYABLE_HALF_SIZE, generateForestLayout } from '../scene/forest/layout';

/**
 * Map data of Forgotten Forest shared by the renderer and the movement rules: one
 * deterministic layout, so what the player sees is exactly what blocks movement.
 */
export const FOREST_LAYOUT = generateForestLayout({
  pines: NATURE_MODELS.pines.nodes.length,
  broadleaf: NATURE_MODELS.broadleaf.nodes.length,
  deadTrees: NATURE_MODELS.deadTreesA.nodes.length + NATURE_MODELS.deadTreesB.nodes.length,
  rocks: NATURE_MODELS.rocks.nodes.length,
  bushes: NATURE_MODELS.bushes.nodes.length,
  grass: NATURE_MODELS.grass.nodes.length,
  flowers: NATURE_MODELS.flowers.nodes.length,
});

/** The 24 x 24 tile playable map; the forest beyond it is scenery only. */
export const PLAYABLE_BOUNDS: Bounds = {
  minX: -PLAYABLE_HALF_SIZE,
  maxX: PLAYABLE_HALF_SIZE,
  minZ: -PLAYABLE_HALF_SIZE,
  maxZ: PLAYABLE_HALF_SIZE,
};

/** Trees and rocks from the layout, plus the NPCs and the chest, which block movement too. */
export const FOREST_COLLISION_MAP: CollisionMap = {
  bounds: PLAYABLE_BOUNDS,
  obstacles: [
    ...createForestObstacles(FOREST_LAYOUT, PLAYABLE_BOUNDS),
    ...interactableObstacles(FOREST_INTERACTABLES),
  ],
};

/** The hero starts on the clearing where the path to the ruins begins. */
export const PLAYER_SPAWN: Vec2 = { x: 2.2, z: 2.0 };
/** Facing "up" the screen, towards the path and the ruins (-X/-Z). */
export const PLAYER_SPAWN_FACING = Math.atan2(-1, -1);
