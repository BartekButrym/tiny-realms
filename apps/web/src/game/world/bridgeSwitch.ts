import type { BridgeState } from './water';

/**
 * For testing the far bank, a development build opens the bridge with `?bridge=open` in the address.
 * Null: nobody has touched the switch, and the bridge is as the quest has left it.
 */
export function bridgeSwitchAtStart(search: string, development: boolean): BridgeState | null {
  return development && new URLSearchParams(search).get('bridge') === 'open' ? 'open' : null;
}
