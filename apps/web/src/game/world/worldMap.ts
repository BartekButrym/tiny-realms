import {
  BRIDGE_OPEN,
  createCollisionMap,
  createInitialGameState,
  nearestFreePosition,
  PLAYER_MOVEMENT,
  questStatus,
  isCompanionFollowing,
  isEnemyStanding,
  interactableObstacles,
  questState,
  standingEnemies,
  type CollisionMap,
  type EncounterId,
  type GameState,
  type Obstacle,
  type Vec2,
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
import { FEN_POOLS, ISLAND_NECK, isBehindGuards } from './gloomfen';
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
    case 'island_mushrooms':
    case 'fen_ghost':
    case 'silent_mine':
      return standingEnemies(state, object.id).length > 0;
    case 'ghost_grave':
      return standingEnemies(state, 'fen_ghost').length > 0;
    case 'mine_shaft':
      return standingEnemies(state, 'silent_mine').length > 0;
    case 'fallen_trunk':
      return standingEnemies(state, 'island_mushrooms').length > 0;
    case 'mira_trapped':
      return questStatus(state, 'lost_healer') !== 'completed';
    case 'mira':
      return questStatus(state, 'lost_healer') === 'completed' && !isCompanionFollowing(state);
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
  return mapFor(activeInteractables(state), bridge);
}

/** The objects without those of one encounter, by the objects and the encounter. */
const withoutEncounter = new WeakMap<
  readonly WorldInteractable[],
  Map<EncounterId, readonly WorldInteractable[]>
>();

/** The same for a fight with `encounterId`: its enemies do not stand in their own way. */
export function fightCollisionMap(
  state: GameState,
  bridge: BridgeState,
  encounterId: EncounterId,
): CollisionMap {
  const objects = activeInteractables(state);
  if (!objects.some(({ id }) => id === encounterId)) return mapFor(objects, bridge);
  const byEncounter = withoutEncounter.get(objects) ?? new Map();
  withoutEncounter.set(objects, byEncounter);
  const others = byEncounter.get(encounterId) ?? objects.filter(({ id }) => id !== encounterId);
  byEncounter.set(encounterId, others);
  return mapFor(others, bridge);
}

/**
 * Where a hero from a save stands: as saved, or next to it where something is now in the way. Whoever
 * was on Mira's island before the mushrooms came is put in front of them, not locked in behind.
 */
export function heroPositionFrom(saved: Vec2, state: GameState, bridge: BridgeState): Vec2 {
  const guarded = activeInteractables(state).some(({ id }) => id === 'island_mushrooms');
  const start = guarded && isBehindGuards(saved) ? ISLAND_NECK : saved;
  return nearestFreePosition(start, PLAYER_MOVEMENT.radius, collisionMapFor(state, bridge));
}

function mapFor(objects: readonly WorldInteractable[], bridge: BridgeState): CollisionMap {
  const known = mapsByObjects[bridge].get(objects);
  if (known) return known;
  const key = mapKey(bridge, objects);
  const map = mapsByContent.get(key) ?? createWorldCollisionMap(bridge, objects);
  mapsByContent.set(key, map);
  mapsByObjects[bridge].set(objects, map);
  return map;
}
