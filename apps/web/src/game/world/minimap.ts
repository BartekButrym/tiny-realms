import type { Vec2 } from '@tiny-realms/engine';
import { VILLAGE_BUILDINGS } from './birchford';
import { PLACE_MODEL_SHAPES, toMap } from './placeModels';
import { WORLD_HALF_SIZE } from './regions';
import { BRIDGE, RIVER_HALF_WIDTH, type BridgeState } from './water';

/**
 * The minimap shows the world as the isometric camera does: turned by 45 degrees and flattened.
 * A path that runs up and to the right on the screen does the same on the map.
 */
const ACROSS = 1 / Math.SQRT2;
const DOWN = 1 / Math.sqrt(6);

/** From (x, z) on the ground to the map, as the six numbers of an SVG matrix. */
export const MAP_MATRIX = [ACROSS, DOWN, -ACROSS, DOWN, 0, 0] as const;

/** Half the size of the diamond that the square world turns into, in map units. */
export const MAP_HALF_WIDTH = 2 * WORLD_HALF_SIZE * ACROSS;
export const MAP_HALF_HEIGHT = 2 * WORLD_HALF_SIZE * DOWN;

/** Where a ground point lies on the map: `x` to the right and `y` down from its middle. */
export function mapPoint(p: Vec2): { readonly x: number; readonly y: number } {
  return { x: (p.x - p.z) * ACROSS, y: (p.x + p.z) * DOWN };
}

/** Clockwise turn of an arrow that points up, for a hero with this `facing`; in radians. */
export function mapHeading(facing: number): number {
  const { x, y } = mapPoint({ x: Math.sin(facing), z: Math.cos(facing) });
  return Math.atan2(x, -y);
}

/** The bridge as strokes across the river: one while it is open, a stump on each bank otherwise. */
export function mapBridge(state: BridgeState): readonly (readonly Vec2[])[] {
  const { center, across } = BRIDGE;
  const at = (distance: number): Vec2 => ({
    x: center.x + across.x * distance,
    z: center.z + across.z * distance,
  });
  const end = RIVER_HALF_WIDTH + 1.4;
  if (state === 'open') return [[at(-end), at(end)]];
  return [-1, 1].map((side) => [at(side * end), at(side * (RIVER_HALF_WIDTH - 0.9))]);
}

/** The ground plans of the village's houses, as corners on the ground. */
export const MAP_BUILDINGS: readonly (readonly Vec2[])[] = VILLAGE_BUILDINGS.flatMap((placement) =>
  PLACE_MODEL_SHAPES[placement.model].footprint.slice(0, 1).map(({ x, z, halfX, halfZ }) =>
    [
      { x: x - halfX, z: z - halfZ },
      { x: x + halfX, z: z - halfZ },
      { x: x + halfX, z: z + halfZ },
      { x: x - halfX, z: z + halfZ },
    ].map((corner) => toMap(placement, corner)),
  ),
);
