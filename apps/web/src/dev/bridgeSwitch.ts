import { PLAYER_MOVEMENT, nearestFreePosition } from '@tiny-realms/engine';
import type { BridgeState } from '../game/world/water';
import { collisionMapFor } from '../game/world/worldMap';
import { bridgeShown, useGameStore } from '../store/gameStore';

/** For testing the far bank: `?bridge=open` in the address. Null: the bridge is as the quest has left it. */
export function bridgeSwitchAtStart(search: string): BridgeState | null {
  return new URLSearchParams(search).get('bridge') === 'open' ? 'open' : null;
}

/** Opens or breaks the bridge whatever the quest says; null leaves it to the quest again. */
export function setBridge(bridgeSwitch: BridgeState | null): void {
  const { player, rules } = useGameStore.getState();
  // Whoever stands on the bridge as it breaks is put on the bank.
  const position = nearestFreePosition(
    player.position,
    PLAYER_MOVEMENT.radius,
    collisionMapFor(rules, bridgeShown({ rules, bridgeSwitch })),
  );
  useGameStore.setState({ bridgeSwitch, player: { ...player, position } });
}
