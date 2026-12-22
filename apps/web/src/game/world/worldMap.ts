import {
  createCollisionMap,
  isEnemyStanding,
  interactableObstacles,
  type CollisionMap,
  type GameState,
  type Obstacle,
} from '@tiny-realms/engine';
import { createForestObstacles } from '../../scene/forest/colliders';
import { PROP_PLACEMENTS, propObstacles } from '../../scene/forest/props';
import { FOREST_LAYOUT, VARIANT_COUNTS } from '../forestMap';
import { WORLD_INTERACTABLES, type WorldInteractable } from '../interactables';
import { FEN_POOLS } from './gloomfen';
import { PLACE_OBSTACLES } from './places';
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
  ...PLACE_OBSTACLES,
  ...FEN_POOLS,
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

/** The world as a new adventure finds it: the goblin in the ruins and the bridge broken. */
export const WORLD_COLLISION_MAP = createWorldCollisionMap('broken');

/** The other maps, made when they are first needed; from then on nothing is allocated. */
const collisionMaps = new Map([['broken goblin', WORLD_COLLISION_MAP]]);

/**
 * The objects that are still in the world: a defeated goblin is gone, so it can no longer
 * be talked to and stops blocking the way.
 */
export function activeInteractables(state: GameState): readonly WorldInteractable[] {
  return isEnemyStanding(state, 'goblin') ? WORLD_INTERACTABLES : WITHOUT_GOBLIN;
}

/** The collision map for the current game state and bridge; always the same object for the same. */
export function collisionMapFor(state: GameState, bridge: BridgeState): CollisionMap {
  const key = isEnemyStanding(state, 'goblin') ? `${bridge} goblin` : bridge;
  let map = collisionMaps.get(key);
  if (!map) {
    map = createWorldCollisionMap(bridge, activeInteractables(state));
    collisionMaps.set(key, map);
  }
  return map;
}
