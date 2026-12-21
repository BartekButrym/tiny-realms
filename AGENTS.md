# AGENTS.md

## Project overview

This repository contains Tiny Realms, a browser-based isometric fantasy RPG.

Before implementing any feature, read `GAME_DESIGN.md`.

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

1. Follow the scope and requirements defined in `GAME_DESIGN.md`.
2. Prefer small, incremental implementations.
3. Do not implement features outside the MVP without approval.
4. Keep game rules independent from React components.
5. The game engine is the source of truth for game state.
6. AI Game Master must never directly modify game state.
7. Validate external data using Zod.
8. Keep TypeScript strict and avoid `any`.
9. Write tests for game mechanics.
10. Do not introduce unnecessary dependencies.

## Working rules

- Inspect the existing code before making changes.
- Explain the implementation plan before substantial changes.
- Implement one logical task at a time.
- Run relevant tests and type checks after changes.
- Do not silently remove existing functionality.
- Document important architectural decisions.
- Ask for approval before introducing major architectural changes.
- Report changed files, commands executed and remaining issues.
