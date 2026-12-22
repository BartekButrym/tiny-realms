import type { PlacePlacement } from './placeModels';
import { BRIDGE, type BridgeState } from './water';

/** Length of one section of the model along the crossing, and how far off centre it is. */
const SECTION_LENGTH = 2.78;
const SECTION_CENTER_Z = -0.48;
const SECTION_CENTER_X = -0.03;

/**
 * The stone bridge on the mine path: three sections in a row, the middle one over the water.
 * It has fallen into the river while the bridge is broken. What blocks comes from
 * `waterObstacles`, for the same two states.
 */
export function bridgePlacements(state: BridgeState): PlacePlacement[] {
  // The model's own +Z runs along the crossing.
  const rotation = Math.atan2(BRIDGE.across.x, BRIDGE.across.z);
  return (state === 'open' ? [-1, 0, 1] : [-1, 1]).map((index) => {
    const along = index * SECTION_LENGTH - SECTION_CENTER_Z;
    return {
      model: 'bridgeSection',
      x: BRIDGE.center.x + BRIDGE.across.x * along - BRIDGE.across.z * SECTION_CENTER_X,
      z: BRIDGE.center.z + BRIDGE.across.z * along + BRIDGE.across.x * SECTION_CENTER_X,
      rotation,
    };
  });
}
