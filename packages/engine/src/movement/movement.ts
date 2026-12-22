import { nearbyObstacles } from './grid';
import { distanceToObstacle, pushOut } from './obstacles';
import type { ActorMovement, Bounds, CollisionMap, MovementConfig, Vec2 } from './types';

/** Longest frame step simulated at once; longer frames (tab switch, hitch) are cut short. */
export const MAX_STEP_SECONDS = 0.1;
/**
 * Longest distance travelled in one collision sub-step. It must stay below the actor
 * radius plus half the thickness of the thinnest obstacle, so an actor can never tunnel through
 * one, whatever its speed.
 */
const MAX_SUBSTEP_DISTANCE = 0.1;
const MAX_RESOLVE_ITERATIONS = 4;
/** Below this share of the intended distance the actor counts as blocked, not moving. */
const MIN_PROGRESS_RATIO = 0.25;
const EPSILON = 1e-9;

export function createActorMovement(position: Vec2, facing = 0): ActorMovement {
  return { position, facing, moving: false, sprinting: false };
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
  const nearby = nearbyObstacles(map, position.x, position.z, radius);
  const count = (nearby ?? map.obstacles).length;
  for (let i = 0; i < count; i += 1) {
    const obstacle = map.obstacles[nearby ? (nearby[i] ?? -1) : i];
    if (obstacle && distanceToObstacle(obstacle, position.x, position.z) < radius - EPSILON) {
      return false;
    }
  }
  return true;
}

/** Step and reach of the search below, in map units; a building is about 10 units long. */
const FREE_SEARCH_STEP = 0.1;
const FREE_SEARCH_REACH = 12;

/**
 * `position` itself when an actor can stand there, otherwise the closest place where it can, to
 * within `FREE_SEARCH_STEP`. For actors that did not walk there: a hero from an older save.
 * Returns `position` clamped to the bounds when everything around it is blocked.
 */
export function nearestFreePosition(position: Vec2, radius: number, map: CollisionMap): Vec2 {
  const start = clampToBounds(position, map.bounds, radius);
  if (isPositionFree(start, radius, map)) return start;
  for (let reach = FREE_SEARCH_STEP; reach <= FREE_SEARCH_REACH; reach += FREE_SEARCH_STEP) {
    const steps = Math.ceil((Math.PI * 2 * reach) / FREE_SEARCH_STEP);
    for (let i = 0; i < steps; i += 1) {
      const angle = (i / steps) * Math.PI * 2;
      const p = { x: start.x + Math.cos(angle) * reach, z: start.z + Math.sin(angle) * reach };
      if (isPositionFree(p, radius, map)) return p;
    }
  }
  return start;
}

/** Position in `nearby` (null: all obstacles) of the first obstacle after `index`. */
function firstAfter(nearby: readonly number[] | null, index: number): number {
  if (!nearby) return index + 1;
  const at = nearby.findIndex((candidate) => candidate > index);
  return at < 0 ? nearby.length : at;
}

/**
 * Pushes a circle out of every obstacle it overlaps, then keeps it inside the bounds.
 * Pushing out along the contact normal makes actors slide along obstacles instead of
 * stopping dead. Returns null if no free position was found (e.g. a gap that is too narrow).
 *
 * The order of the pushes affects the result, so with a grid the obstacles are still visited
 * in list order, and a push into another cell continues there from the same place: the outcome
 * is exactly that of checking the whole list.
 */
function resolveCollisions(p: Vec2, radius: number, map: CollisionMap): Vec2 | null {
  let x = p.x;
  let z = p.z;
  for (let iteration = 0; iteration < MAX_RESOLVE_ITERATIONS; iteration += 1) {
    let overlapped = false;
    let nearby = nearbyObstacles(map, x, z, radius);
    let at = 0;
    while (at < (nearby ?? map.obstacles).length) {
      const index = nearby ? (nearby[at] ?? -1) : at;
      at += 1;
      const obstacle = map.obstacles[index];
      const pushed = obstacle ? pushOut(obstacle, x, z, radius) : null;
      if (!pushed) continue;
      overlapped = true;
      x = pushed.x;
      z = pushed.z;
      const next = nearbyObstacles(map, x, z, radius);
      if (next !== nearby) {
        nearby = next;
        at = firstAfter(nearby, index);
      }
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
 * @param sprint whether the actor runs at `config.sprintFactor` times its walking speed.
 */
export function stepMovement(
  actor: ActorMovement,
  direction: Vec2,
  deltaSeconds: number,
  map: CollisionMap,
  config: MovementConfig,
  sprint = false,
): ActorMovement {
  const length = Math.hypot(direction.x, direction.z);
  const dt = Math.min(MAX_STEP_SECONDS, Math.max(0, deltaSeconds));
  if (length < EPSILON || dt === 0) {
    return actor.moving ? { ...actor, moving: false, sprinting: false } : actor;
  }

  const dirX = direction.x / length;
  const dirZ = direction.z / length;
  const distance = config.speed * (sprint ? config.sprintFactor : 1) * dt;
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
  const moving = travelled >= distance * MIN_PROGRESS_RATIO;
  return {
    position,
    facing: facingFromDirection({ x: dirX, z: dirZ }),
    moving,
    sprinting: moving && sprint,
  };
}
