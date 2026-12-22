import type { Bounds, BoxObstacle, Obstacle, Vec2 } from './types';

const EPSILON = 1e-9;

/** The point of the segment a-b closest to (x, z). */
function closestOnSegment(a: Vec2, b: Vec2, x: number, z: number): Vec2 {
  const abx = b.x - a.x;
  const abz = b.z - a.z;
  const lengthSq = abx * abx + abz * abz;
  if (lengthSq < EPSILON) return a;
  const t = Math.min(1, Math.max(0, ((x - a.x) * abx + (z - a.z) * abz) / lengthSq));
  return { x: a.x + abx * t, z: a.z + abz * t };
}

/** (x, z) in the box's own axes, relative to its centre. */
function toBox(box: BoxObstacle, x: number, z: number): Vec2 {
  const dx = x - box.x;
  const dz = z - box.z;
  const cos = Math.cos(box.rotation);
  const sin = Math.sin(box.rotation);
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
}

function fromBox(box: BoxObstacle, x: number, z: number): Vec2 {
  const cos = Math.cos(box.rotation);
  const sin = Math.sin(box.rotation);
  return { x: box.x + x * cos + z * sin, z: box.z - x * sin + z * cos };
}

/**
 * Pushes a circle of `radius` at (x, z) away from `centre` until they are `distance` apart.
 * `fallback` is the direction used when the circle sits exactly on the centre.
 */
function pushFrom(centre: Vec2, distance: number, x: number, z: number, fallback: Vec2) {
  const dx = x - centre.x;
  const dz = z - centre.z;
  const distanceSq = dx * dx + dz * dz;
  if (distanceSq >= distance * distance) return null;
  const length = Math.sqrt(distanceSq);
  const nx = length > EPSILON ? dx / length : fallback.x;
  const nz = length > EPSILON ? dz / length : fallback.z;
  return { x: centre.x + nx * distance, z: centre.z + nz * distance };
}

const ANY_DIRECTION: Vec2 = { x: 1, z: 0 };

/** A direction square to the segment, for a circle whose centre lies on it. */
function perpendicular(a: Vec2, b: Vec2): Vec2 {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  if (length < EPSILON) return ANY_DIRECTION;
  return { x: -(b.z - a.z) / length, z: (b.x - a.x) / length };
}

/**
 * Where a circle of `radius` at (x, z) has to move to stop overlapping the obstacle, along the
 * contact normal, or null when they do not overlap.
 */
export function pushOut(obstacle: Obstacle, x: number, z: number, radius: number): Vec2 | null {
  switch (obstacle.kind) {
    case 'capsule': {
      const closest = closestOnSegment(obstacle.a, obstacle.b, x, z);
      return pushFrom(
        closest,
        obstacle.radius + radius,
        x,
        z,
        perpendicular(obstacle.a, obstacle.b),
      );
    }
    case 'box': {
      const local = toBox(obstacle, x, z);
      const outX = Math.abs(local.x) - obstacle.halfX;
      const outZ = Math.abs(local.z) - obstacle.halfZ;
      if (outX >= radius || outZ >= radius) return null;
      const signX = local.x < 0 ? -1 : 1;
      const signZ = local.z < 0 ? -1 : 1;
      if (outX <= 0 || outZ <= 0) {
        // In front of a side (or inside the box): leave through the nearest side.
        return outX > outZ
          ? fromBox(obstacle, signX * (obstacle.halfX + radius), local.z)
          : fromBox(obstacle, local.x, signZ * (obstacle.halfZ + radius));
      }
      const corner = { x: signX * obstacle.halfX, z: signZ * obstacle.halfZ };
      const pushed = pushFrom(corner, radius, local.x, local.z, ANY_DIRECTION);
      return pushed && fromBox(obstacle, pushed.x, pushed.z);
    }
    default:
      return pushFrom(obstacle, obstacle.radius + radius, x, z, ANY_DIRECTION);
  }
}

/** Distance from (x, z) to the obstacle's edge; negative or zero inside it. */
export function distanceToObstacle(obstacle: Obstacle, x: number, z: number): number {
  switch (obstacle.kind) {
    case 'capsule': {
      const closest = closestOnSegment(obstacle.a, obstacle.b, x, z);
      return Math.hypot(x - closest.x, z - closest.z) - obstacle.radius;
    }
    case 'box': {
      const local = toBox(obstacle, x, z);
      const outX = Math.abs(local.x) - obstacle.halfX;
      const outZ = Math.abs(local.z) - obstacle.halfZ;
      return outX > 0 && outZ > 0 ? Math.hypot(outX, outZ) : Math.max(outX, outZ);
    }
    default:
      return Math.hypot(x - obstacle.x, z - obstacle.z) - obstacle.radius;
  }
}

/** The axis-aligned rectangle around an obstacle. */
export function obstacleBounds(obstacle: Obstacle): Bounds {
  switch (obstacle.kind) {
    case 'capsule': {
      const { a, b, radius } = obstacle;
      return {
        minX: Math.min(a.x, b.x) - radius,
        maxX: Math.max(a.x, b.x) + radius,
        minZ: Math.min(a.z, b.z) - radius,
        maxZ: Math.max(a.z, b.z) + radius,
      };
    }
    case 'box': {
      const cos = Math.abs(Math.cos(obstacle.rotation));
      const sin = Math.abs(Math.sin(obstacle.rotation));
      const reachX = obstacle.halfX * cos + obstacle.halfZ * sin;
      const reachZ = obstacle.halfX * sin + obstacle.halfZ * cos;
      return {
        minX: obstacle.x - reachX,
        maxX: obstacle.x + reachX,
        minZ: obstacle.z - reachZ,
        maxZ: obstacle.z + reachZ,
      };
    }
    default:
      return {
        minX: obstacle.x - obstacle.radius,
        maxX: obstacle.x + obstacle.radius,
        minZ: obstacle.z - obstacle.radius,
        maxZ: obstacle.z + obstacle.radius,
      };
  }
}
