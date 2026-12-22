import type { CircleObstacle, Vec2 } from '../movement/types';
import type { Interactable } from './types';

/** Distance from `position` to the object, or null when the object is out of its range. */
function distanceInRange(position: Vec2, object: Interactable): number | null {
  const distance = Math.hypot(object.position.x - position.x, object.position.z - position.z);
  return distance <= object.interactionRange ? distance : null;
}

/**
 * Returns the interactable object closest to `position` among those whose interaction range
 * contains it, or null when none is in range. Equal distances are resolved by id, so the
 * result never depends on the order of `objects`.
 */
export function findNearestInteractable<T extends Interactable>(
  position: Vec2,
  objects: readonly T[],
): T | null {
  let nearest: T | null = null;
  let nearestDistance = Infinity;
  for (const object of objects) {
    const distance = distanceInRange(position, object);
    if (distance === null) continue;
    if (
      distance < nearestDistance ||
      (distance === nearestDistance && nearest !== null && object.id < nearest.id)
    ) {
      nearest = object;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/** Interactable objects block movement like any other map obstacle. */
export function interactableObstacles(objects: readonly Interactable[]): CircleObstacle[] {
  return objects
    .filter((object) => object.collisionRadius > 0)
    .map((object) => ({
      x: object.position.x,
      z: object.position.z,
      radius: object.collisionRadius,
    }));
}
