import type { Vec2 } from '../movement/types';

/**
 * How free-roaming enemies move. Pure: where a group is follows from
 * how long the adventure has been running, so nothing about it has to be kept or saved.
 */

/** A short way there and back; a single point is a group that only stands there. */
export type PatrolRoute = readonly [Vec2, ...Vec2[]];

/** How long a group stands at either end of its route, in seconds. */
export const PATROL_PAUSE_SECONDS = 2.5;

const between = (a: Vec2, b: Vec2) => Math.hypot(b.x - a.x, b.z - a.z);

function routeLength(route: PatrolRoute): number {
  return route.slice(1).reduce((sum, point, i) => sum + between(route[i] ?? point, point), 0);
}

function pointAlong(route: PatrolRoute, distance: number): Vec2 {
  let left = distance;
  let from = route[0];
  for (const to of route.slice(1)) {
    const length = between(from, to);
    if (left <= length && length > 0) {
      const t = left / length;
      return { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
    }
    left -= length;
    from = to;
  }
  return from;
}

/** Where a group on `route` is after `seconds`: there, a pause, back, a pause. */
export function patrolPosition(route: PatrolRoute, speed: number, seconds: number): Vec2 {
  const length = routeLength(route);
  if (length === 0 || speed <= 0) return route[0];
  const walk = length / speed;
  const leg = walk + PATROL_PAUSE_SECONDS;
  const time = Math.max(0, seconds) % (2 * leg);
  const isBack = time >= leg;
  const walked = Math.min(walk, isBack ? time - leg : time) * speed;
  return pointAlong(route, isBack ? length - walked : walked);
}
