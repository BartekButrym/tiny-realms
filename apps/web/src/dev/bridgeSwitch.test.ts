import { beforeEach, describe, expect, it } from 'vitest';
import { PLAYER_MOVEMENT, createActorMovement, isPositionFree } from '@tiny-realms/engine';
import { BRIDGE } from '../game/world/water';
import { WORLD_COLLISION_MAP } from '../game/world/worldMap';
import { bridgeShown, useGameStore } from '../store/gameStore';
import { bridgeSwitchAtStart, setBridge } from './bridgeSwitch';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();
const across = () => {
  const { x, z } = game().player.position;
  return (x - BRIDGE.center.x) * BRIDGE.across.x + (z - BRIDGE.center.z) * BRIDGE.across.z;
};
const onAxis = (distance: number) => ({
  x: BRIDGE.center.x + BRIDGE.across.x * distance,
  z: BRIDGE.center.z + BRIDGE.across.z * distance,
});

/** Two seconds of sprinting straight at the far bank. */
function crossOver() {
  useGameStore.setState({ player: createActorMovement(onAxis(-3.5)) });
  for (let i = 0; i < 150; i += 1) game().movePlayer(BRIDGE.across, 1 / 60, true);
}

describe('the development switch of the bridge', () => {
  beforeEach(() => useGameStore.setState(initialState, true));

  it('is read from the address', () => {
    expect(bridgeSwitchAtStart('?bridge=open')).toBe('open');
    expect(bridgeSwitchAtStart('')).toBeNull();
    expect(bridgeSwitchAtStart('?bridge=1')).toBeNull();
  });

  it('lets the hero cross only while it is open', () => {
    crossOver();
    expect(across()).toBeLessThan(-2);
    setBridge('open');
    crossOver();
    expect(across()).toBeGreaterThan(3);
  });

  it('stays open in a new adventure', () => {
    setBridge('open');
    game().restart();
    expect(bridgeShown(game())).toBe('open');
  });

  it('does not leave the hero in the river when it is closed again', () => {
    setBridge('open');
    useGameStore.setState({ player: createActorMovement(BRIDGE.center) });
    setBridge('broken');
    const { position } = game().player;
    expect(isPositionFree(position, PLAYER_MOVEMENT.radius, WORLD_COLLISION_MAP)).toBe(true);
  });
});
