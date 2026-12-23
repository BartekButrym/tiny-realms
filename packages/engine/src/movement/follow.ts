import { facingFromDirection, isPositionFree, MAX_STEP_SECONDS, stepMovement } from './movement';
import type { ActorMovement, CollisionMap, MovementConfig, Vec2 } from './types';

/**
 * How a companion follows the hero: along the trail of the hero's past positions, so it never needs
 * a way of its own around obstacles. Only movement, never a rule: no action depends on where it is.
 */
export const FOLLOW = {
  /** Where it stops, along the trail. */
  distance: 1.2,
  /** It starts walking a little later than it stops, so it does not twitch with every step. */
  startDistance: 1.35,
  /** Further behind than this it runs, until it is as close as `walkDistance`. */
  runDistance: 2.4,
  walkDistance: 1.6,
  /** So much faster than the sprint of the hero it runs then: it would never catch up otherwise. */
  catchUpFactor: 1.25,
  /** Closer than this to a hero who walks at it, it steps aside. */
  personalSpace: 0.75,
  /** It appears next to the hero when it is this far away, or has been stuck for so long. */
  maxDistance: 12,
  stuckSeconds: 1.5,
  /** Sent away, it is gone once it is this far from the hero: out of sight on any screen. */
  leaveDistance: 18,
} as const;

/** How far apart the points of the trail are. */
const TRAIL_STEP = 0.25;
/** About 50 units; a companion that far behind has been brought back long before. */
const TRAIL_LENGTH = 200;
/** No hero walks this far between two frames: this one woke up or was put somewhere else. */
const TELEPORT_DISTANCE = 1;
/** So close to a point of the trail it has been reached. */
const REACHED = 0.02;
/** Below this share of the way it wanted to go it counts as stuck. */
const MIN_PROGRESS_RATIO = 0.25;
const CLEAR_CHECK_STEP = 0.1;
/** The directions `placeFollower` tries, from behind the hero to both sides. */
const PLACE_ANGLES = 16;

export type Follower = {
  readonly actor: ActorMovement;
  /** Where the hero has been, oldest first, from where the companion is now. */
  readonly trail: readonly Vec2[];
  /** Where it has walked itself, oldest first: the way back when it is sent away. */
  readonly walked: readonly Vec2[];
  /** For how many seconds it has wanted to walk and could not. */
  readonly stuckFor: number;
};

const distanceBetween = (a: Vec2, b: Vec2) => Math.hypot(b.x - a.x, b.z - a.z);
const directionTo = (a: Vec2, b: Vec2): Vec2 => ({ x: b.x - a.x, z: b.z - a.z });

export function createFollower(actor: ActorMovement): Follower {
  return { actor, trail: [], walked: [], stuckFor: 0 };
}

/**
 * The trail once the hero is at `hero`; the same one until they have moved a step. A hero who comes
 * back to an earlier point cuts off the detour, so nobody walks it after them.
 */
export function extendTrail(trail: readonly Vec2[], hero: Vec2): readonly Vec2[] {
  const last = trail[trail.length - 1];
  if (last && distanceBetween(last, hero) < TRAIL_STEP) return trail;
  const met = trail.findIndex((point) => distanceBetween(point, hero) < TRAIL_STEP);
  if (met >= 0) return trail.slice(0, met + 1);
  return [...trail, hero].slice(-TRAIL_LENGTH);
}

/** Whether an actor can walk straight from `a` to `b`. */
function isWayClear(a: Vec2, b: Vec2, radius: number, map: CollisionMap): boolean {
  const steps = Math.max(1, Math.ceil(distanceBetween(a, b) / CLEAR_CHECK_STEP));
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    if (!isPositionFree(p, radius, map)) return false;
  }
  return true;
}

/**
 * A companion next to a hero who has no trail yet: behind them, or where there is room and a clear
 * way to them. Without any it shares their spot, as the two never collide.
 */
export function placeFollower(hero: ActorMovement, map: CollisionMap, radius: number): Follower {
  const { position, facing } = hero;
  for (let i = 0; i <= PLACE_ANGLES; i += 1) {
    const turn = Math.ceil(i / 2) * (i % 2 === 0 ? 1 : -1) * ((2 * Math.PI) / PLACE_ANGLES);
    const angle = facing + Math.PI + turn;
    const spot = {
      x: position.x + Math.sin(angle) * FOLLOW.distance,
      z: position.z + Math.cos(angle) * FOLLOW.distance,
    };
    if (isWayClear(position, spot, radius, map)) {
      return createFollower(standing(spot, facing));
    }
  }
  return createFollower(standing(position, facing));
}

const standing = (position: Vec2, facing: number): ActorMovement => ({
  position,
  facing,
  moving: false,
  sprinting: false,
});

/** Back near the hero: on the trail, where the hero has walked, so never behind a wall or a river. */
function bringBack(
  trail: readonly Vec2[],
  hero: ActorMovement,
  map: CollisionMap,
  radius: number,
): Follower {
  let left: number = FOLLOW.distance;
  let from = hero.position;
  for (let i = trail.length - 1; i >= 0; i -= 1) {
    const point = trail[i];
    if (!point) break;
    left -= distanceBetween(from, point);
    if (left <= TRAIL_STEP / 2 && isPositionFree(point, radius, map)) {
      const facing = facingFromDirection(directionTo(point, hero.position));
      return {
        ...createFollower(standing(point, facing)),
        trail: trail.slice(i + 1),
        walked: trail.slice(0, i + 1),
      };
    }
    from = point;
  }
  return placeFollower(hero, map, radius);
}

/** How far it still has to walk to the hero. */
function wayLeft(from: Vec2, trail: readonly Vec2[], hero: Vec2): number {
  let length = 0;
  let at = from;
  for (const point of trail) {
    length += distanceBetween(at, point);
    at = point;
  }
  return length + distanceBetween(at, hero);
}

function stop(follower: Follower, trail: readonly Vec2[]): Follower {
  const { actor, stuckFor } = follower;
  if (!actor.moving && stuckFor === 0 && trail === follower.trail) return follower;
  return { ...follower, actor: { ...actor, moving: false, sprinting: false }, trail, stuckFor: 0 };
}

/** Out of the way of the hero: to the side of one who walks, away from one who stands. */
function stepAside(
  follower: Follower,
  hero: ActorMovement,
  seconds: number,
  map: CollisionMap,
  config: MovementConfig,
): Follower {
  const away = directionTo(hero.position, follower.actor.position);
  const heading = { x: Math.sin(hero.facing), z: Math.cos(hero.facing) };
  const side = heading.z * away.x - heading.x * away.z < 0 ? -1 : 1;
  const sideways = { x: heading.z * side, z: -heading.x * side };
  const other = { x: -sideways.x, z: -sideways.z };
  for (const direction of [sideways, other]) {
    const actor = stepMovement(follower.actor, direction, seconds, map, config);
    if (actor.moving) return { ...follower, actor, stuckFor: 0 };
  }
  return stop(follower, follower.trail);
}

/** Walks up to `distance` along the trail and then towards the hero. */
function followTrail(
  { actor: start, trail: points }: Pick<Follower, 'actor' | 'trail'>,
  hero: Vec2,
  distance: number,
  sprint: boolean,
  map: CollisionMap,
  config: MovementConfig,
): { readonly actor: ActorMovement; readonly trail: readonly Vec2[] } {
  const speed = config.speed * (sprint ? config.sprintFactor : 1);
  let actor = start;
  let next = 0;
  let left = distance;
  while (left > 1e-6) {
    const target = points[next] ?? hero;
    const gap = distanceBetween(actor.position, target);
    if (gap <= REACHED) {
      if (next >= points.length) break;
      next += 1;
      continue;
    }
    const length = Math.min(left, gap);
    const before = actor.position;
    actor = stepMovement(actor, directionTo(before, target), length / speed, map, config, sprint);
    left -= length;
    if (distanceBetween(before, actor.position) < length * MIN_PROGRESS_RATIO) break;
  }
  return { actor, trail: next === 0 ? points : points.slice(next) };
}

/** Out of sight, or with nowhere left to go: see `stepLeaving`. */
const GONE = null;
/** For so long it looks for a way on before it gives up. */
const LEAVE_STUCK_SECONDS = 0.5;

/**
 * Advances a companion who has been sent away: back the way it came, and on from there away from the
 * hero, until it is out of sight. Null once it is gone.
 */
export function stepLeaving(
  follower: Follower,
  hero: ActorMovement,
  deltaSeconds: number,
  map: CollisionMap,
  config: MovementConfig,
): Follower | null {
  const seconds = Math.min(MAX_STEP_SECONDS, Math.max(0, deltaSeconds));
  if (seconds === 0) return follower;
  const { actor, walked } = follower;
  const { position } = actor;
  const straight = distanceBetween(position, hero.position);
  if (straight > FOLLOW.leaveDistance) return GONE;
  const back = [...walked].reverse();
  const away = directionTo(hero.position, position);
  const onwards = back.at(-1) ?? position;
  const length = Math.max(straight, 1e-6);
  const beyond = { x: onwards.x + away.x / length, z: onwards.z + away.z / length };
  const distance = config.speed * seconds;
  const next = followTrail({ actor, trail: back }, beyond, distance, false, map, config);
  const progress = distanceBetween(position, next.actor.position);
  const stuckFor = progress < distance * MIN_PROGRESS_RATIO ? follower.stuckFor + seconds : 0;
  if (stuckFor >= LEAVE_STUCK_SECONDS) {
    // The way back is blocked: straight away from the hero then, or not at all.
    return walked.length > 0 ? { ...follower, walked: [], stuckFor: 0 } : GONE;
  }
  return {
    actor: { ...next.actor, moving: true, sprinting: false },
    trail: [],
    walked: [...next.trail].reverse(),
    stuckFor,
  };
}

/**
 * Advances the companion by one frame, after the hero has moved. It keeps `FOLLOW.distance` behind
 * and runs when it falls back; it never stands in the way, as the hero does not collide with it and
 * it steps aside. `config` is that of the hero: it is as fast and as wide.
 */
export function stepFollower(
  follower: Follower,
  hero: ActorMovement,
  deltaSeconds: number,
  map: CollisionMap,
  config: MovementConfig,
): Follower {
  const next = advance(follower, hero, deltaSeconds, map, config);
  const { position } = next.actor;
  const isPutElsewhere = next.walked !== follower.walked;
  if (position === follower.actor.position || isPutElsewhere) return next;
  const walked = extendTrail(next.walked, position);
  return walked === next.walked ? next : { ...next, walked };
}

function advance(
  follower: Follower,
  hero: ActorMovement,
  deltaSeconds: number,
  map: CollisionMap,
  config: MovementConfig,
): Follower {
  const seconds = Math.min(MAX_STEP_SECONDS, Math.max(0, deltaSeconds));
  if (seconds === 0) return follower;
  const { actor } = follower;
  const last = follower.trail[follower.trail.length - 1];
  if (last && distanceBetween(last, hero.position) > TELEPORT_DISTANCE) {
    return placeFollower(hero, map, config.radius);
  }

  const trail = extendTrail(follower.trail, hero.position);
  const straight = distanceBetween(actor.position, hero.position);
  if (straight > FOLLOW.maxDistance) return bringBack(trail, hero, map, config.radius);
  if (
    straight <= FOLLOW.distance &&
    isWayClear(actor.position, hero.position, config.radius, map)
  ) {
    // Close enough, so the way the hero took does not matter any more.
    const here = trail.length === 1 ? trail : trail.slice(-1);
    if (straight < FOLLOW.personalSpace && hero.moving) {
      return stepAside({ ...follower, trail: here }, hero, seconds, map, config);
    }
    return stop(follower, here);
  }

  const way = wayLeft(actor.position, trail, hero.position);
  if (way <= (actor.moving ? FOLLOW.distance : FOLLOW.startDistance)) return stop(follower, trail);
  // Behind a hero who sprints it goes on running, instead of falling back and catching up in turns.
  const sprint =
    way > (actor.sprinting ? FOLLOW.walkDistance : FOLLOW.runDistance) ||
    (actor.sprinting && hero.sprinting);
  const pace =
    way > FOLLOW.runDistance
      ? { ...config, sprintFactor: config.sprintFactor * FOLLOW.catchUpFactor }
      : config;
  const speed = pace.speed * (sprint ? pace.sprintFactor : 1);
  const distance = Math.min(speed * seconds, way - FOLLOW.distance);
  const walked = followTrail({ ...follower, trail }, hero.position, distance, sprint, map, pace);
  const progress = distanceBetween(actor.position, walked.actor.position);
  const stuckFor = progress < distance * MIN_PROGRESS_RATIO ? follower.stuckFor + seconds : 0;
  if (stuckFor >= FOLLOW.stuckSeconds) return bringBack(trail, hero, map, config.radius);
  const moving = stuckFor === 0;
  return {
    ...follower,
    actor: { ...walked.actor, moving, sprinting: moving && sprint },
    trail: walked.trail,
    stuckFor,
  };
}
