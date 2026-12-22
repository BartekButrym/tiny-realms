import type { Vec2 } from '@tiny-realms/engine';
import { createPolylineField, distance } from '../../scene/forest/geometry';
import type { PlaceModelId, PlacePlacement } from './placeModels';
import { getRegion } from './regions';

/**
 * The village of Birchford (docs/EXPANSION.md, section 3), placed by hand around its square.
 * The camera looks from +X/+Z: the inn, the stable and the smithy stand up the screen with
 * their fronts to it, the houses to the right, and the near side of the square is left open, so
 * the people on it are never hidden. The paths from the camp and to the lake meet on the square.
 */
const QUARTER = Math.PI / 2;

const at = (model: PlaceModelId, x: number, z: number, rotation = 0): PlacePlacement => ({
  model,
  x,
  z,
  rotation,
});

/** Where Mira waits once she is back: beside the porch of the inn, across from the innkeeper. */
export const MIRA_INN_SPOT: Vec2 = { x: 29.3, z: 21.4 };

export const VILLAGE_BUILDINGS: readonly PlacePlacement[] = [
  at('inn', 29.6, 16.2),
  at('stable', 18.6, 19.8, QUARTER),
  at('blacksmith', 24, 31.6, QUARTER),
  at('house1', 39.4, 15.2),
  at('house1', 44.4, 19.4),
  at('house2', 45, 26.6, Math.PI),
];

export const VILLAGE_PROPS: readonly PlacePlacement[] = [
  // The square.
  at('well', 34.9, 29, 0.5),
  at('marketStand', 37.2, 25.2, -0.15),
  at('crate', 38.7, 24.2, 0.3),
  at('bags', 38.7, 26.2, 0.8),
  at('bench', 36.9, 30.6, -2.4),
  at('bench', 29.4, 22.7, 0.1),
  at('lantern', 27.2, 21.3, QUARTER / 2),
  at('lantern', 36.6, 21.6, QUARTER / 2),
  at('lantern', 28.6, 29.2, QUARTER / 2),
  at('lantern', 36.4, 32.4, QUARTER / 2),
  // The inn's side wall.
  at('barrel', 33, 18.4, 0.2),
  at('barrel', 33.1, 17.5, 1.1),
  at('crate', 32.9, 16.5, 0.1),
  // The smithy's yard.
  at('anvil', 27.1, 35.6, 0.6),
  at('barrel', 26.2, 37, 0.4),
  // The stable's yard.
  at('hay', 22, 24.6, 0.3),
  at('hay', 22.4, 25.2, 1),
  at('cart', 31.4, 35.4, 1.9),
  at('hay', 33.4, 36.2, 0.6),
  // Fences around the open side, and behind the houses.
  at('fence', 28, 38.8),
  at('fence', 30.1, 38.8),
  at('fence', 32.2, 38.8),
  at('fence', 34.3, 38.8),
  at('fence', 48, 25, QUARTER),
  at('fence', 48, 27.1, QUARTER),
  at('fence', 48, 29.2, QUARTER),
  at('fence', 41.9, 33.6, QUARTER),
  at('fence', 41.9, 35.7, QUARTER),
  at('fence', 36.4, 38.8),
  at('fence', 38.5, 38.8),
  at('fence', 40.6, 38.4, 0.35),
];

export const BIRCHFORD_PLACEMENTS: readonly PlacePlacement[] = [
  ...VILLAGE_BUILDINGS,
  ...VILLAGE_PROPS,
];

/** The birches between the houses: the random ones hardly find room there. */
export const VILLAGE_BIRCHES: readonly Vec2[] = [
  { x: 24, z: 14 },
  { x: 32.6, z: 10 },
  { x: 43.3, z: 13.8 },
  { x: 48.4, z: 20.6 },
  { x: 49.8, z: 31.4 },
  { x: 44.4, z: 33.4 },
  { x: 43.4, z: 38.4 },
  { x: 35.8, z: 40.8 },
  { x: 30.2, z: 41 },
  { x: 24.4, z: 40.4 },
  { x: 19.4, z: 37.4 },
  { x: 17.6, z: 31.4 },
  { x: 13.8, z: 25.2 },
];

/** No trees here: the camera looks over this spot at the people on the square. */
export const VILLAGE_CLEARING = { center: { x: 34.4, z: 33.4 }, radius: 1 } as const;

export const SQUARE = { center: getRegion('birchford').center, radius: 4.8 } as const;

/** Trodden ground from the square to the doors. */
const LANES: readonly (readonly Vec2[])[] = [
  [SQUARE.center, { x: 29.5, z: 19.6 }],
  [SQUARE.center, { x: 27.4, z: 31.6 }],
  [
    { x: 28.4, z: 27 },
    { x: 23, z: 27.7 },
    { x: 18.2, z: 27.9 },
  ],
  [SQUARE.center, { x: 38.6, z: 20.4 }, { x: 39.5, z: 17.8 }],
  [
    { x: 38.6, z: 20.4 },
    { x: 42, z: 21.9 },
    { x: 44.5, z: 22 },
  ],
  [SQUARE.center, { x: 40, z: 28.6 }, { x: 45.1, z: 29.4 }],
];

const LANE_HALF_WIDTH = 0.55;
const LANE_REACH = 4;
const laneDistance = createPolylineField(LANES, LANE_REACH);

/** Signed distance to the square or a lane, negative on it, at most about `LANE_REACH`. */
export function villageGroundDistance(p: Vec2): number {
  return Math.min(distance(p, SQUARE.center) - SQUARE.radius, laneDistance(p) - LANE_HALF_WIDTH);
}
