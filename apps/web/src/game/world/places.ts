import { distanceToObstacle, type Vec2 } from '@tiny-realms/engine';
import { distance } from '../../scene/forest/geometry';
import { VILLAGERS } from '../interactables';
import {
  BIRCHFORD_PLACEMENTS,
  VILLAGE_BUILDINGS,
  VILLAGE_CLEARING,
  villageGroundDistance,
} from './birchford';
import { LAKE_CLEARING, MIRROR_LAKE_PLACEMENTS, SHORE_ROCKS } from './mirrorLake';
import { bridgePlacements } from './bridge';
import { doorsOf, placementObstacles, type PlacePlacement } from './placeModels';
import { getRegion } from './regions';
import { BRIDGE, PIER } from './water';

/** The places whose models are only loaded once the hero comes near. */
export type PlaceId = 'birchford' | 'mirror_lake' | 'bridge';

type Circle = { readonly center: Vec2; readonly radius: number };

const PLACE_AREAS: Readonly<Record<PlaceId, Circle>> = {
  birchford: getRegion('birchford'),
  mirror_lake: getRegion('mirror_lake'),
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
];
const OBSTACLES = placementObstacles(PLACE_PLACEMENTS);

const BUILDING_OBSTACLES = placementObstacles(VILLAGE_BUILDINGS);

/** Spots that have to stay free: the doorsteps, the villagers and the foot of the pier. */
const KEEP_FREE: readonly Circle[] = [
  ...doorsOf(PLACE_PLACEMENTS).map((door) => ({ center: door.position, radius: 0.9 })),
  ...VILLAGERS.map((villager) => ({ center: villager.position, radius: 0.4 })),
  { center: { x: PIER.x, z: PIER.shoreZ + 0.6 }, radius: 0.9 },
  ...bridgePlacements('open').map(({ x, z }) => ({ center: { x, z }, radius: 1.9 })),
];

/** The circles outside which none of the below matters. */
const AREAS: readonly Circle[] = [
  { center: getRegion('birchford').center, radius: 22 },
  { center: getRegion('mirror_lake').center, radius: 16 },
  { center: BRIDGE.center, radius: 8 },
];

const isInAreas = (p: Vec2) => AREAS.some(({ center, radius }) => distance(p, center) < radius);

/**
 * How far `p` is from the walls of the nearest building, or from a clearing. Trees need room for
 * their crowns.
 */
export function wallDistance(p: Vec2): number {
  if (!isInAreas(p)) return Infinity;
  return Math.min(
    ...[LAKE_CLEARING, VILLAGE_CLEARING].map((c) => distance(p, c.center) - c.radius),
    ...BUILDING_OBSTACLES.map((o) => distanceToObstacle(o, p.x, p.z)),
  );
}

/**
 * How far `p` is from anything people built, put or trod there. Vegetation keeps its distance,
 * so nothing grows through a wall, on the square or in front of a door.
 */
export function builtDistance(p: Vec2): number {
  if (!isInAreas(p)) return Infinity;
  let nearest = villageGroundDistance(p);
  for (const obstacle of OBSTACLES) {
    nearest = Math.min(nearest, distanceToObstacle(obstacle, p.x, p.z));
  }
  for (const { center, radius } of KEEP_FREE) {
    nearest = Math.min(nearest, distance(p, center) - radius);
  }
  for (const rock of SHORE_ROCKS) nearest = Math.min(nearest, distance(p, rock) - rock.scale * 0.7);
  return nearest;
}
