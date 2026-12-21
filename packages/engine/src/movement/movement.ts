import type { ActorMovement, Bounds, CollisionMap, MovementConfig, Vec2 } from './types';

/** Longest frame step simulated at once; longer frames (tab switch, hitch) are cut short. */
export const MAX_STEP_SECONDS = 0.1;
/**
 * Longest distance travelled in one collision sub-step. It must stay below the smallest
 * obstacle radius plus the actor radius so an actor can never tunnel through an obstacle.
 */
const MAX_SUBSTEP_DISTANCE = 0.1;
const MAX_RESOLVE_ITERATIONS = 4;
/** Below this share of the intended distance the actor counts as blocked, not moving. */
const MIN_PROGRESS_RATIO = 0.25;
const EPSILON = 1e-9;

export function createActorMovement(position: Vec2, facing = 0): ActorMovement {
  return { position, facing, moving: false };
}

/** Heading (rotation around the vertical axis) for a direction; 0 faces +Z. */
export function facingFromDirection(direction: Vec2): number {
  return Math.atan2(direction.x, direction.z);
}

function clampToBounds(p: Vec2, bounds: Bounds, radius: number): Vec2 {
  return {
    x: Math.min(bounds.maxX - radius, Math.max(bounds.minX + radius, p.x)),
    z: Math.min(bounds.maxZ - radius, Math.max(bounds.minZ + radius, p.z)),
  };
}

/** True if a circle of `radius` at `position` lies inside the bounds and overlaps no obstacle. */
export function isPositionFree(position: Vec2, radius: number, map: CollisionMap): boolean {
  const { bounds } = map;
  if (
    position.x - radius < bounds.minX - EPSILON ||
    position.x + radius > bounds.maxX + EPSILON ||
    position.z - radius < bounds.minZ - EPSILON ||
    position.z + radius > bounds.maxZ + EPSILON
  ) {
    return false;
  }
  for (const obstacle of map.obstacles) {
    const minDistance = obstacle.radius + radius;
    const dx = position.x - obstacle.x;
    const dz = position.z - obstacle.z;
    if (dx * dx + dz * dz < minDistance * minDistance - EPSILON) return false;
  }
  return true;
}

/**
 * Pushes a circle out of every obstacle it overlaps, then keeps it inside the bounds.
 * Pushing out along the contact normal makes actors slide along obstacles instead of
 * stopping dead. Returns null if no free position was found (e.g. a gap that is too narrow).
 */
function resolveCollisions(p: Vec2, radius: number, map: CollisionMap): Vec2 | null {
  let x = p.x;
  let z = p.z;
  for (let iteration = 0; iteration < MAX_RESOLVE_ITERATIONS; iteration += 1) {
    let overlapped = false;
    for (const obstacle of map.obstacles) {
      const minDistance = obstacle.radius + radius;
      const dx = x - obstacle.x;
      const dz = z - obstacle.z;
      if (Math.abs(dx) >= minDistance || Math.abs(dz) >= minDistance) continue;
      const distanceSq = dx * dx + dz * dz;
      if (distanceSq >= minDistance * minDistance) continue;
      overlapped = true;
      const distance = Math.sqrt(distanceSq);
      // Exactly on the centre: any direction works, pick one deterministically.
      const nx = distance > EPSILON ? dx / distance : 1;
      const nz = distance > EPSILON ? dz / distance : 0;
      x = obstacle.x + nx * minDistance;
      z = obstacle.z + nz * minDistance;
    }
    const clamped = clampToBounds({ x, z }, map.bounds, radius);
    x = clamped.x;
    z = clamped.z;
    if (!overlapped) return clamped;
  }
  const result = { x, z };
  return isPositionFree(result, radius, map) ? result : null;
}

/**
 * Advances an actor by one frame of continuous movement on the X/Z plane.
 *
 * @param direction desired movement direction in world space; its length is ignored
 *   (zero means "stand still").
 * @param deltaSeconds frame time; clamped to `MAX_STEP_SECONDS`.
 */
export function stepMovement(
  actor: ActorMovement,
  direction: Vec2,
  deltaSeconds: number,
  map: CollisionMap,
  config: MovementConfig,
): ActorMovement {
  const length = Math.hypot(direction.x, direction.z);
  const dt = Math.min(MAX_STEP_SECONDS, Math.max(0, deltaSeconds));
  if (length < EPSILON || dt === 0) {
    return actor.moving ? { ...actor, moving: false } : actor;
  }

  const dirX = direction.x / length;
  const dirZ = direction.z / length;
  const distance = config.speed * dt;
  const substeps = Math.max(1, Math.ceil(distance / MAX_SUBSTEP_DISTANCE));
  const stepLength = distance / substeps;

  let position = actor.position;
  for (let i = 0; i < substeps; i += 1) {
    const candidate = { x: position.x + dirX * stepLength, z: position.z + dirZ * stepLength };
    const resolved = resolveCollisions(candidate, config.radius, map);
    if (!resolved) break;
    position = resolved;
  }

  const travelled = Math.hypot(position.x - actor.position.x, position.z - actor.position.z);
  return {
    position,
    facing: facingFromDirection({ x: dirX, z: dirZ }),
    moving: travelled >= distance * MIN_PROGRESS_RATIO,
  };
}
