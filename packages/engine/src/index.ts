// Tiny Realms game engine: the single source of truth for game state.
//
// Rules are pure functions over plain data, with randomness injected as `Rng`. The whole game
// state changes only through the reducer:
//   applyAction(state, action, rng) -> { state, events }
// This package must not import React, Three.js, browser or Node APIs.
export * from './movement/types';
export * from './movement/config';
export {
  MAX_STEP_SECONDS,
  createActorMovement,
  facingFromDirection,
  isPositionFree,
  nearestFreePosition,
  stepMovement,
} from './movement/movement';
export * from './movement/follow';
export { createCollisionMap } from './movement/grid';
export { distanceToObstacle } from './movement/obstacles';
export * from './interaction/types';
export { findNearestInteractable, interactableObstacles } from './interaction/interaction';

// RPG rules (dice, checks, HP, combat, inventory, loot, quests).
export * from './rng/rng';
export * from './dice/dice';
export * from './stats/stats';
export * from './checks/checks';
export * from './hp/hp';
export * from './progression/progression';
export * from './combat/damage';
export * from './combat/combat';
export * from './companion/types';
export * from './companion/companion';
export * from './enemy/types';
export * from './enemy/definitions';
export * from './enemy/enemies';
export * from './enemy/roaming';
export * from './inventory/items';
export * from './inventory/inventory';
export * from './loot/loot';
export * from './quest/types';
export * from './quest/progress';
export * from './quest/definitions';
export * from './game/config';
export * from './game/types';
export * from './game/state';
export * from './game/availability';
export { applyAction, restoreGameState } from './game/applyAction';
