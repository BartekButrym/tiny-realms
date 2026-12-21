// Tiny Realms game engine: the single source of truth for game state.
//
// Rules (dice, checks, combat, inventory, chest, quest state machine, movement and collision)
// are implemented here in later stages as a pure reducer:
//   applyAction(state, action, rng) -> { state, events }
// This package must not import React, Three.js, browser or Node APIs.
export {};
