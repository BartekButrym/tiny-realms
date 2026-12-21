import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PLAYER_MOVEMENT } from '@tiny-realms/engine';
import { PLAYER_SPAWN } from '../game/forestMap';
import { useGameStore } from './gameStore';

const initialState = useGameStore.getState();

describe('useGameStore', () => {
  beforeEach(() => {
    useGameStore.setState(initialState, true);
  });

  it('starts the hero idle at the spawn point', () => {
    const { player } = useGameStore.getState();
    expect(player.position).toEqual(PLAYER_SPAWN);
    expect(player.moving).toBe(false);
  });

  it('moves the hero through the engine at the configured speed', () => {
    useGameStore.getState().movePlayer({ x: -1, z: 0 }, 0.05);
    const { player } = useGameStore.getState();
    expect(player.position.x).toBeCloseTo(PLAYER_SPAWN.x - PLAYER_MOVEMENT.speed * 0.05);
    expect(player.position.z).toBeCloseTo(PLAYER_SPAWN.z);
    expect(player.moving).toBe(true);
  });

  it('does not notify subscribers while the hero stands still', () => {
    const listener = vi.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    useGameStore.getState().movePlayer({ x: 0, z: 0 }, 1 / 60);
    unsubscribe();
    expect(listener).not.toHaveBeenCalled();
  });
});
