import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { useGameStore } from '../store/gameStore';

// No backend in unit tests: conversations use the static scripts unless a test injects a
// Game Master client. Tests start in the forest, past the title screen.
useGameStore.setState({ gameMaster: null, started: true });

afterEach(() => {
  cleanup();
});
