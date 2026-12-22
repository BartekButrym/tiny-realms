import {
  createCollisionMap,
  interactableObstacles,
  type CollisionMap,
  type GameState,
  type Obstacle,
} from '@tiny-realms/engine';
import { createForestObstacles } from '../../scene/forest/colliders';
import { PROP_PLACEMENTS, propObstacles } from '../../scene/forest/props';
import { FOREST_LAYOUT, VARIANT_COUNTS } from '../forestMap';
import { WORLD_INTERACTABLES, type WorldInteractable } from '../interactables';
import { placementObstacles } from './placeModels';
import { PLACE_PLACEMENTS } from './places';
import { WORLD_BOUNDS } from './regions';
import { generateWorldVegetation } from './vegetation';
import { waterObstacles, type BridgeState } from './water';

/**
 * The map of the whole world, shared by the renderer and the movement rules: one deterministic
 * set of data, so what the player sees is exactly what blocks movement.
 */
export const WORLD_VEGETATION = generateWorldVegetation(FOREST_LAYOUT, VARIANT_COUNTS);

const SCENERY_OBSTACLES: readonly Obstacle[] = [
  ...createForestObstacles(WORLD_VEGETATION, WORLD_BOUNDS),
  ...propObstacles(PROP_PLACEMENTS),
  ...placementObstacles(PLACE_PLACEMENTS),
];

/** Trees, rocks, buildings, props, water and the given objects, for either state of the bridge. */
export function createWorldCollisionMap(
  bridge: BridgeState,
  objects: readonly WorldInteractable[] = WORLD_INTERACTABLES,
): CollisionMap {
  return createCollisionMap(WORLD_BOUNDS, [
    ...waterObstacles(bridge),
    ...SCENERY_OBSTACLES,
    ...interactableObstacles(objects),
  ]);
}

const WITHOUT_GOBLIN = WORLD_INTERACTABLES.filter((object) => object.id !== 'goblin');

/** The bridge is broken until the quest that repairs it exists (stage 14). */
export const WORLD_COLLISION_MAP = createWorldCollisionMap('broken');
const COLLISION_MAP_WITHOUT_GOBLIN = createWorldCollisionMap('broken', WITHOUT_GOBLIN);

/**
 * The objects that are still in the world: a defeated goblin is gone, so it can no longer
 * be talked to and stops blocking the way.
 */
export function activeInteractables(state: GameState): readonly WorldInteractable[] {
  return state.goblin.alive ? WORLD_INTERACTABLES : WITHOUT_GOBLIN;
}

/** The collision map for the current game state (one of two prebuilt maps, no allocation). */
export function collisionMapFor(state: GameState): CollisionMap {
  return state.goblin.alive ? WORLD_COLLISION_MAP : COLLISION_MAP_WITHOUT_GOBLIN;
}
