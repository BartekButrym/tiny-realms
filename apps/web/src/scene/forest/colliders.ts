import type { Bounds, CircleObstacle } from '@tiny-realms/engine';
import type { Placement } from './layout';

/**
 * Blocking radius of each tree category at placement scale 1, in map units.
 *
 * The real trunks are very thin (about 0.1-0.2 units after scaling), so the colliders are
 * gameplay sizes: roughly the trunk plus the lowest foliage, so the hero never walks
 * visibly into a tree. Measured from the GLB vertices near the ground (see Stage 2 notes
 * in docs/ARCHITECTURE.md).
 */
const TREE_RADIUS_AT_SCALE_1 = {
  pines: 0.8,
  broadleaf: 0.75,
  deadTrees: 0.6,
  // Tall bare trunks: the lowest branches are above the hero's head.
  birches: 0.6,
  maples: 0.65,
} as const;

type BlockingLayout = { readonly rocks: readonly Placement[] } & {
  readonly [K in keyof typeof TREE_RADIUS_AT_SCALE_1]?: readonly Placement[];
};

/**
 * Ground footprint radius of each rock variant (Rock_1 ... Rock_5) at scale 1, measured
 * from the GLB vertices. Rocks are irregular, so the collider covers most of the footprint.
 */
const ROCK_FOOTPRINT_RADIUS = [0.6, 0.79, 0.57, 0.57, 0.97] as const;
const ROCK_COVERAGE = 0.85;

/** Smallest collider: keeps the engine's sub-step size safe for tunnelling. */
export const MIN_OBSTACLE_RADIUS = 0.2;

function obstacle(p: Placement, radius: number): CircleObstacle {
  return { x: p.x, z: p.z, radius: Math.max(MIN_OBSTACLE_RADIUS, radius) };
}

function isNear(p: Placement, bounds: Bounds, margin: number): boolean {
  return (
    p.x >= bounds.minX - margin &&
    p.x <= bounds.maxX + margin &&
    p.z >= bounds.minZ - margin &&
    p.z <= bounds.maxZ + margin
  );
}

/**
 * Builds the blocking obstacles (trees and rocks) for the walkable area from the forest
 * layout. Bushes, grass and flowers do not block movement. Objects far outside the bounds
 * can never be reached, so they are left out.
 */
export function createForestObstacles(layout: BlockingLayout, bounds: Bounds): CircleObstacle[] {
  const margin = 2;
  const result: CircleObstacle[] = [];
  for (const category of ['pines', 'broadleaf', 'deadTrees', 'birches', 'maples'] as const) {
    for (const p of layout[category] ?? []) {
      if (isNear(p, bounds, margin)) {
        result.push(obstacle(p, TREE_RADIUS_AT_SCALE_1[category] * p.scale));
      }
    }
  }
  for (const p of layout.rocks) {
    const footprint = ROCK_FOOTPRINT_RADIUS[p.variant];
    if (footprint === undefined) {
      throw new Error(`Unknown rock variant ${p.variant}`);
    }
    if (isNear(p, bounds, margin)) {
      result.push(obstacle(p, footprint * ROCK_COVERAGE * p.scale));
    }
  }
  return result;
}
