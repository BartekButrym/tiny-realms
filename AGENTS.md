# AGENTS.md

## Project overview

This repository contains Tiny Realms, a browser-based isometric fantasy RPG.

The MVP is finished. `GAME_DESIGN.md` describes the MVP, and `docs/EXPANSION.md` describes the
expansion (stages 7–17). Where they differ, `docs/EXPANSION.md` wins.

Before implementing any feature, follow the "Stage workflow" below.

## Technology stack

- TypeScript
- React
- Vite
- Three.js
- React Three Fiber
- @react-three/drei
- Zustand
- Zod
- Howler.js
- Node.js
- Fastify
- Vitest

## Development principles

1. Follow the scope and requirements defined in `docs/EXPANSION.md`, and in `GAME_DESIGN.md` for
   everything the expansion does not change.
2. Prefer small, incremental implementations.
3. Implement only the current stage of `docs/EXPANSION.md`.
4. Keep game rules independent from React components.
5. The game engine is the source of truth for game state.
6. AI Game Master must never directly modify game state.
7. Validate external data using Zod.
8. Keep TypeScript strict and avoid `any`.
9. Write tests for game mechanics.
10. Do not introduce unnecessary dependencies.

## Stage workflow

1. Read `docs/PROGRESS.md` and only the `docs/EXPANSION.md` sections the stage names. Inspect the
   code before planning.
2. Present a short plan (files, order, risks, open questions) and wait for approval.
3. Work in small runnable slices, with tests for engine rules, and commit after each slice.
4. Never break the static, no-AI playthrough.
5. When the save format changes, bump `SAVE_VERSION` and write a tested migration from the previous
   version.
6. At the end run `npm run check`, and update `docs/PROGRESS.md`, `docs/ARCHITECTURE.md`,
   `docs/ASSET_CREDITS.md` and `README.md` where affected. Report the changed files, the commands
   run, the remaining issues and what the user should test by hand.

## Working rules

- Inspect the existing code before making changes.
- Explain the implementation plan before substantial changes.
- Implement one logical task at a time.
- Run relevant tests and type checks after changes.
- Do not silently remove existing functionality.
- Document important architectural decisions.
- Ask for approval before introducing major architectural changes.
- Report changed files, commands executed and remaining issues.
