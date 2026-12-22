import {
  BRIDGE_OPEN,
  createCollisionMap,
  createInitialGameState,
  isEnemyStanding,
  interactableObstacles,
  questState,
  standingEnemies,
  type CollisionMap,
  type GameState,
  type Obstacle,
} from '@tiny-realms/engine';
import { createForestObstacles } from '../../scene/forest/colliders';
import { PROP_PLACEMENTS, propObstacles } from '../../scene/forest/props';
import { FOREST_LAYOUT, VARIANT_COUNTS } from '../forestMap';
import {
  WORLD_INTERACTABLES,
  isPickupObject,
  type PickupObject,
  type WorldInteractable,
} from '../interactables';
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

/** The bridge as the quest has left it. */
export function bridgeOf(state: GameState): BridgeState {
  return state.flags.includes(BRIDGE_OPEN) ? 'open' : 'broken';
}

function isThere(object: WorldInteractable, state: GameState): boolean {
  if (isPickupObject(object)) return isPickupThere(object, state);
  switch (object.id) {
    case 'goblin':
      return isEnemyStanding(state, 'goblin');
    case 'broken_bridge':
      return bridgeOf(state) === 'broken';
    case 'pier_crabs':
      return standingEnemies(state, 'pier_crabs').length > 0;
    default:
      return true;
  }
}

/** Whether something still lies on the ground; the engine's `pick_up` asks the same. */
export function isPickupThere({ id, questId }: PickupObject, state: GameState): boolean {
  const { status, approach } = questState(state, questId);
  return !state.taken.includes(id) && approach === null && status !== 'completed';
}

const activeObjects = new WeakMap<GameState, readonly WorldInteractable[]>();

/**
 * The objects that are in the world right now: a defeated goblin is gone, so it can no longer be
 * talked to and stops blocking the way, lured crabs have left, and what has been taken is not lying there any more. The
 * same list for the same state, as this is asked in every frame.
 */
export function activeInteractables(state: GameState): readonly WorldInteractable[] {
  let objects = activeObjects.get(state);
  if (!objects) {
    objects = WORLD_INTERACTABLES.filter((object) => isThere(object, state));
    activeObjects.set(state, objects);
  }
  return objects;
}

/** The objects a new adventure starts with. */
const START_OBJECTS = activeInteractables(createInitialGameState());

/** Trees, rocks, buildings, props, water and the given objects, for either state of the bridge. */
export function createWorldCollisionMap(
  bridge: BridgeState,
  objects: readonly WorldInteractable[] = START_OBJECTS,
): CollisionMap {
  return createCollisionMap(WORLD_BOUNDS, [
    ...waterObstacles(bridge),
    ...SCENERY_OBSTACLES,
    ...interactableObstacles(objects),
  ]);
}

/** The world as a new adventure finds it: the goblin in the ruins and the bridge broken. */
export const WORLD_COLLISION_MAP = createWorldCollisionMap('broken');

const mapKey = (bridge: BridgeState, objects: readonly WorldInteractable[]) =>
  [bridge, ...objects.filter((o) => o.collisionRadius > 0).map(({ id }) => id)].join(' ');

/** The maps by what blocks in them, each made when it is first needed. */
const mapsByContent = new Map([[mapKey('broken', START_OBJECTS), WORLD_COLLISION_MAP]]);
/** The same by the objects, so that nothing is put together in every frame. */
const mapsByObjects: Readonly<
  Record<BridgeState, WeakMap<readonly WorldInteractable[], CollisionMap>>
> = { broken: new WeakMap(), open: new WeakMap() };

/** The collision map for the current game state and bridge; always the same object for the same. */
export function collisionMapFor(state: GameState, bridge: BridgeState): CollisionMap {
  const objects = activeInteractables(state);
  const known = mapsByObjects[bridge].get(objects);
  if (known) return known;
  const key = mapKey(bridge, objects);
  const map = mapsByContent.get(key) ?? createWorldCollisionMap(bridge, objects);
  mapsByContent.set(key, map);
  mapsByObjects[bridge].set(objects, map);
  return map;
}
