import type { Vec2 } from '@tiny-realms/engine';
import { NATURE_MODELS } from '../scene/assets/natureModels';
import { generateForestLayout } from '../scene/forest/layout';

/** How many model variants each kind of vegetation has. */
export const VARIANT_COUNTS = {
  pines: NATURE_MODELS.pines.nodes.length,
  broadleaf: NATURE_MODELS.broadleaf.nodes.length,
  deadTrees: NATURE_MODELS.deadTreesA.nodes.length + NATURE_MODELS.deadTreesB.nodes.length,
  rocks: NATURE_MODELS.rocks.nodes.length,
  bushes: NATURE_MODELS.bushes.nodes.length,
  grass: NATURE_MODELS.grass.nodes.length,
  flowers: NATURE_MODELS.flowers.nodes.length,
  birches: NATURE_MODELS.birches.nodes.length,
  maples: NATURE_MODELS.maples.nodes.length,
} as const;

/**
 * The vegetation of the old Forgotten Forest. `world/worldMap.ts` makes room in it for the new
 * paths and adds the rest of the world.
 */
export const FOREST_LAYOUT = generateForestLayout(VARIANT_COUNTS);

/** The hero starts on the clearing where the path to the ruins begins. */
export const PLAYER_SPAWN: Vec2 = { x: 2.2, z: 2.0 };
/** Facing "up" the screen, towards the path and the ruins (-X/-Z). */
export const PLAYER_SPAWN_FACING = Math.atan2(-1, -1);
