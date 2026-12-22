import type { BoxObstacle, CapsuleObstacle, Obstacle, Vec2 } from '@tiny-realms/engine';
import { createPolylineField, distance, sampleCatmullRom } from '../../scene/forest/geometry';
import { getRegion } from './regions';

/**
 * The river and the lake (docs/EXPANSION.md, section 4). The water surface, the banks, the
 * vegetation and the collisions all come from this data, so what looks like water blocks.
 */
export const RIVER_HALF_WIDTH = 2;

export const LAKE = { center: getRegion('mirror_lake').center, radius: 8 } as const;

const SAMPLES_PER_SEGMENT = 10;

/** Each reach starts or ends off the map, so the water never stops in view of the camera. */
export const RIVER_WEST: readonly Vec2[] = sampleCatmullRom(
  [
    { x: -76, z: -9 },
    { x: -54, z: -14 },
    { x: -38, z: -18 },
    { x: -20, z: -22 },
    { x: 0, z: -28 },
    { x: 22, z: -28 },
    { x: 28, z: -28 },
  ],
  SAMPLES_PER_SEGMENT,
);
export const RIVER_EAST: readonly Vec2[] = sampleCatmullRom(
  [
    { x: 36, z: -32 },
    { x: 40, z: -38 },
    { x: 48, z: -54 },
    { x: 58, z: -76 },
  ],
  SAMPLES_PER_SEGMENT,
);

/** How far from the water `waterDistance` is exact; further away it returns this. */
const WATER_REACH = 6;
const riverDistance = createPolylineField([RIVER_WEST, RIVER_EAST], WATER_REACH + RIVER_HALF_WIDTH);

/** Signed distance to the water's edge, negative in the water, at most `WATER_REACH`. */
export function waterDistance(p: Vec2): number {
  return Math.min(
    WATER_REACH,
    riverDistance(p) - RIVER_HALF_WIDTH,
    distance(p, LAKE.center) - LAKE.radius,
  );
}

/** The only way across the river. `along` points down the river, `across` to the far bank. */
const BRIDGE_ALONG: Vec2 = (() => {
  const length = Math.hypot(20, 6);
  return { x: 20 / length, z: -6 / length };
})();

export const BRIDGE = {
  center: { x: -14, z: -24 },
  /** Half of the free width of the crossing. */
  halfWidth: 1.5,
  along: BRIDGE_ALONG,
  across: { x: BRIDGE_ALONG.z, z: -BRIDGE_ALONG.x },
} as const;

/**
 * The fisherman's pier: a strip of planks from the shore into the lake, square to the X axis.
 * It can be walked on, but it ends in deep water, so it leads nowhere.
 */
export const PIER = {
  x: LAKE.center.x,
  halfWidth: 1,
  /** On the shore, where the planks begin. */
  shoreZ: LAKE.center.z + LAKE.radius + 0.6,
  /** Out on the lake, where they end. */
  endZ: LAKE.center.z + 3.5,
} as const;

/** Whether `p` is over the planks, where the water does not block. */
export function isOnPier(p: Vec2): boolean {
  return Math.abs(p.x - PIER.x) <= PIER.halfWidth && p.z >= PIER.endZ && p.z <= PIER.shoreZ;
}

/** `broken`: a gap in the path that nobody can cross. `open`: the crossing is free. */
export type BridgeState = 'broken' | 'open';

/** A stretch of river next to or under the bridge, square to it: `from` to `to` along the river. */
function riverBlock(from: number, to: number): BoxObstacle {
  const middle = (from + to) / 2;
  return {
    kind: 'box',
    x: BRIDGE.center.x + BRIDGE.along.x * middle,
    z: BRIDGE.center.z + BRIDGE.along.z * middle,
    halfX: (to - from) / 2,
    halfZ: RIVER_HALF_WIDTH + 0.1,
    // Three.js turns local +X to (cos, -sin).
    rotation: Math.atan2(-BRIDGE.along.z, BRIDGE.along.x),
  };
}

/** Length of the square-ended blocks beside the bridge, which cover the round capsule ends. */
const ABUTMENT = 3;

function capsulesAlong(points: readonly Vec2[], radius: number): CapsuleObstacle[] {
  const result: CapsuleObstacle[] = [];
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b) result.push({ kind: 'capsule', a, b, radius });
  }
  return result;
}

const reachObstacles = (points: readonly Vec2[]) => capsulesAlong(points, RIVER_HALF_WIDTH);

/** The west reach cut in two, leaving the crossing and the blocks beside it out. */
function westReachAroundBridge(): CapsuleObstacle[] {
  const gap = BRIDGE.halfWidth + RIVER_HALF_WIDTH;
  const position = (p: Vec2) =>
    (p.x - BRIDGE.center.x) * BRIDGE.along.x + (p.z - BRIDGE.center.z) * BRIDGE.along.z;
  const at = (side: number): Vec2 => ({
    x: BRIDGE.center.x + BRIDGE.along.x * gap * side,
    z: BRIDGE.center.z + BRIDGE.along.z * gap * side,
  });
  return [
    ...reachObstacles([...RIVER_WEST.filter((p) => position(p) < -gap), at(-1)]),
    ...reachObstacles([at(1), ...RIVER_WEST.filter((p) => position(p) > gap)]),
  ];
}

/**
 * The lake without the strip under the pier: a round middle that starts where the pier ends, a
 * ring of capsules around it that stops short of the pier, and slices that fill the corners
 * between the round ends of the ring and the straight sides of the pier.
 */
function lakeObstacles(): Obstacle[] {
  const { center, radius } = LAKE;
  const middle = PIER.endZ - center.z;
  const ringWidth = (radius - middle) / 2;
  const ringRadius = middle + ringWidth;
  const pierAngle = Math.PI / 2;
  const gap = Math.asin((PIER.halfWidth + ringWidth) / ringRadius);
  const RING_PARTS = 40;
  const ring = Array.from({ length: RING_PARTS + 1 }, (_, i): Vec2 => {
    const angle = pierAngle + gap + ((Math.PI * 2 - 2 * gap) * i) / RING_PARTS;
    return {
      x: center.x + Math.cos(angle) * ringRadius,
      z: center.z + Math.sin(angle) * ringRadius,
    };
  });
  const SLICES = 5;
  const width = ringWidth / SLICES;
  const slices = Array.from({ length: SLICES }, (_, i) => PIER.halfWidth + (i + 0.5) * width);
  return [
    { x: center.x, z: center.z, radius: middle },
    ...capsulesAlong(ring, ringWidth),
    ...slices.flatMap((offset) => {
      const length = Math.sqrt(radius ** 2 - offset ** 2);
      return [-1, 1].map((side): BoxObstacle => ({
        kind: 'box',
        x: center.x + side * offset,
        z: center.z + length / 2,
        halfX: width / 2,
        halfZ: length / 2,
        rotation: 0,
      }));
    }),
  ];
}

/** Everything that keeps the hero out of the water, for either state of the bridge. */
export function waterObstacles(bridge: BridgeState): Obstacle[] {
  const { halfWidth } = BRIDGE;
  return [
    ...westReachAroundBridge(),
    riverBlock(-halfWidth - ABUTMENT, -halfWidth),
    riverBlock(halfWidth, halfWidth + ABUTMENT),
    ...reachObstacles(RIVER_EAST),
    ...lakeObstacles(),
    ...(bridge === 'broken' ? [riverBlock(-halfWidth, halfWidth)] : []),
  ];
}
