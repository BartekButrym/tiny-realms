import { distanceToObstacle, type Obstacle, type Vec2 } from '@tiny-realms/engine';
import { distance } from '../../scene/forest/geometry';
import { VILLAGERS } from '../interactables';
import {
  BIRCHFORD_PLACEMENTS,
  MIRA_INN_SPOT,
  VILLAGE_BUILDINGS,
  VILLAGE_CLEARING,
  villageGroundDistance,
} from './birchford';
import { LAKE_CLEARING, MIRROR_LAKE_PLACEMENTS, SHORE_ROCKS } from './mirrorLake';
import { bridgePlacements } from './bridge';
import { doorsOf, placementObstacles, type PlacePlacement } from './placeModels';
import {
  CROWN_SPOT,
  FALLEN_TRUNK,
  GLOOMFEN_PLACEMENTS,
  GRAVE_OBSTACLES,
  GRAVEYARD,
  ISLAND,
  MEDALLION_SPOT,
  poolDistance,
  type Circle,
} from './gloomfen';
import { GREYRIDGE_PLACEMENTS, RIDGE_WALLS, allowedHeight, ridgeSpaceDistance } from './greyridge';
import { getRegion } from './regions';
import { BRIDGE, PIER } from './water';

/** The places whose models are only loaded once the hero comes near. */
export type PlaceId = 'birchford' | 'mirror_lake' | 'gloomfen' | 'greyridge' | 'bridge';

const PLACE_AREAS: Readonly<Record<PlaceId, Circle>> = {
  birchford: getRegion('birchford'),
  mirror_lake: getRegion('mirror_lake'),
  gloomfen: getRegion('gloomfen'),
  greyridge: getRegion('greyridge'),
  bridge: { center: BRIDGE.center, radius: 4 },
};

/**
 * How far from the edge of a place its models are loaded. A tall building shows up from about
 * 20 units away (its roof reaches into the screen from below), the rest is time to load. The
 * camp is further than this from every place, so a new game starts without their models.
 */
export const LOAD_DISTANCE = 22;

export function isPlaceNear(id: PlaceId, p: Vec2): boolean {
  const { center, radius } = PLACE_AREAS[id];
  return distance(p, center) < radius + LOAD_DISTANCE;
}

/** Every building and prop that blocks the way. */
export const PLACE_PLACEMENTS: readonly PlacePlacement[] = [
  ...BIRCHFORD_PLACEMENTS,
  ...MIRROR_LAKE_PLACEMENTS,
  ...GLOOMFEN_PLACEMENTS,
  ...GREYRIDGE_PLACEMENTS,
];

/** The same as obstacles, with what is drawn without a model file. */
export const PLACE_OBSTACLES: readonly Obstacle[] = [
  ...placementObstacles(PLACE_PLACEMENTS),
  ...GRAVE_OBSTACLES,
  FALLEN_TRUNK.obstacle,
  ...RIDGE_WALLS,
];

const BUILDING_OBSTACLES = placementObstacles(VILLAGE_BUILDINGS);

/** Spots that have to stay free: the doorsteps, the villagers and the foot of the pier. */
const KEEP_FREE: readonly Circle[] = [
  ...doorsOf(PLACE_PLACEMENTS).map((door) => ({ center: door.position, radius: 0.9 })),
  ...VILLAGERS.map((villager) => ({ center: villager.position, radius: 0.4 })),
  { center: { x: PIER.x, z: PIER.shoreZ + 0.6 }, radius: 0.9 },
  { center: MIRA_INN_SPOT, radius: 0.4 },
  { center: CROWN_SPOT, radius: 0.6 },
  { center: MEDALLION_SPOT, radius: 0.6 },
  // Grass may grow on the island, but no tree.
  { center: ISLAND.center, radius: 0.1 },
  ...bridgePlacements('open').map(({ x, z }) => ({ center: { x, z }, radius: 1.9 })),
];

/** The circles outside which none of the below matters. */
const AREAS: readonly Circle[] = [
  { center: getRegion('birchford').center, radius: 22 },
  { center: getRegion('mirror_lake').center, radius: 16 },
  { center: getRegion('gloomfen').center, radius: 24 },
  { center: getRegion('greyridge').center, radius: 24 },
  { center: BRIDGE.center, radius: 8 },
];

/** No trees here: among them the graves, which are to be seen between the trunks around them. */
const CLEARINGS: readonly Circle[] = [
  LAKE_CLEARING,
  VILLAGE_CLEARING,
  { center: GRAVEYARD.center, radius: GRAVEYARD.radius - 0.6 },
];

const isInAreas = (p: Vec2) => AREAS.some(({ center, radius }) => distance(p, center) < radius);

/**
 * How far `p` is from the walls of the nearest building, or from a clearing. Trees need room for
 * their crowns.
 */
export function wallDistance(p: Vec2): number {
  if (!isInAreas(p)) return Infinity;
  return Math.min(
    ...CLEARINGS.map((c) => distance(p, c.center) - c.radius),
    ...BUILDING_OBSTACLES.map((o) => distanceToObstacle(o, p.x, p.z)),
  );
}

/**
 * How far `p` is from anything people built, put or trod there, from a pool of the fen or
 * from the ground inside the walls of Greyridge. Vegetation keeps its distance, so nothing grows through a wall, on the square or in front of a door.
 */
export function builtDistance(p: Vec2): number {
  if (!isInAreas(p)) return Infinity;
  let nearest = Math.min(villageGroundDistance(p), poolDistance(p), ridgeSpaceDistance(p));
  for (const obstacle of PLACE_OBSTACLES) {
    nearest = Math.min(nearest, distanceToObstacle(obstacle, p.x, p.z));
  }
  for (const { center, radius } of KEEP_FREE) {
    nearest = Math.min(nearest, distance(p, center) - radius);
  }
  for (const rock of SHORE_ROCKS) nearest = Math.min(nearest, distance(p, rock) - rock.scale * 0.7);
  return nearest;
}

/** Whether something of this height at `p` would stand between the camera and the mine. */
export function hidesTheMine(p: Vec2, height: number): boolean {
  return isInAreas(p) && height > allowedHeight(p);
}
