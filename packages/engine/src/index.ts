// Tiny Realms game engine: the single source of truth for game state.
//
// Rules (dice, checks, combat, inventory, chest, quest state machine) are implemented here in
// later stages as a pure reducer:
//   applyAction(state, action, rng) -> { state, events }
// This package must not import React, Three.js, browser or Node APIs.
export * from './movement/types';
export * from './movement/config';
export {
  MAX_STEP_SECONDS,
  createActorMovement,
  facingFromDirection,
  isPositionFree,
  stepMovement,
} from './movement/movement';
export * from './interaction/types';
export { findNearestInteractable, interactableObstacles } from './interaction/interaction';
