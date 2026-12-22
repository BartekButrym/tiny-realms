import type { BridgeState } from './water';

/**
 * The bridge at the start of the game: broken, until the quest that repairs it exists (stage 14).
 * For testing the far bank, a development build opens it with `?bridge=open` in the address.
 */
export function bridgeAtStart(search: string, development: boolean): BridgeState {
  return development && new URLSearchParams(search).get('bridge') === 'open' ? 'open' : 'broken';
}
