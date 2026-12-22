import {
  interactableObstacles,
  type Bounds,
  type CollisionMap,
  type GameState,
  type Vec2,
} from '@tiny-realms/engine';
import { NATURE_MODELS } from '../scene/assets/natureModels';
import { FOREST_INTERACTABLES, type ForestInteractable } from './interactables';
import { createForestObstacles } from '../scene/forest/colliders';
import { PLAYABLE_HALF_SIZE, generateForestLayout } from '../scene/forest/layout';
import { PROP_PLACEMENTS, propObstacles } from '../scene/forest/props';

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
 * Map data of Forgotten Forest shared by the renderer and the movement rules: one
 * deterministic layout, so what the player sees is exactly what blocks movement.
 */
export const FOREST_LAYOUT = generateForestLayout(VARIANT_COUNTS);

/** The 24 x 24 tile playable map; the forest beyond it is scenery only. */
export const PLAYABLE_BOUNDS: Bounds = {
  minX: -PLAYABLE_HALF_SIZE,
  maxX: PLAYABLE_HALF_SIZE,
  minZ: -PLAYABLE_HALF_SIZE,
  maxZ: PLAYABLE_HALF_SIZE,
};

const FOREST_OBSTACLES = [
  ...createForestObstacles(FOREST_LAYOUT, PLAYABLE_BOUNDS),
  ...propObstacles(PROP_PLACEMENTS),
];

function collisionMapWith(objects: readonly ForestInteractable[]): CollisionMap {
  return {
    bounds: PLAYABLE_BOUNDS,
    obstacles: [...FOREST_OBSTACLES, ...interactableObstacles(objects)],
  };
}

const WITHOUT_GOBLIN = FOREST_INTERACTABLES.filter((object) => object.id !== 'goblin');

/** Trees, rocks, the camp and the ruins, plus the NPCs and the chest, which block movement too. */
export const FOREST_COLLISION_MAP: CollisionMap = collisionMapWith(FOREST_INTERACTABLES);
const COLLISION_MAP_WITHOUT_GOBLIN: CollisionMap = collisionMapWith(WITHOUT_GOBLIN);

/**
 * The objects that are still in the world: a defeated goblin is gone, so it can no longer
 * be talked to and stops blocking the way.
 */
export function activeInteractables(state: GameState): readonly ForestInteractable[] {
  return state.goblin.alive ? FOREST_INTERACTABLES : WITHOUT_GOBLIN;
}

/** The collision map for the current game state (one of two prebuilt maps, no allocation). */
export function collisionMapFor(state: GameState): CollisionMap {
  return state.goblin.alive ? FOREST_COLLISION_MAP : COLLISION_MAP_WITHOUT_GOBLIN;
}

/** The hero starts on the clearing where the path to the ruins begins. */
export const PLAYER_SPAWN: Vec2 = { x: 2.2, z: 2.0 };
/** Facing "up" the screen, towards the path and the ruins (-X/-Z). */
export const PLAYER_SPAWN_FACING = Math.atan2(-1, -1);
