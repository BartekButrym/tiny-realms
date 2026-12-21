import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { useGameStore } from '../store/gameStore';

// No backend in unit tests: conversations use the static scripts unless a test injects a
// Game Master client.
useGameStore.setState({ gameMaster: null });

afterEach(() => {
  cleanup();
});
