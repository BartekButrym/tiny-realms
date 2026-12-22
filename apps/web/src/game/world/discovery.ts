import type { Vec2 } from '@tiny-realms/engine';
import { regionAt, type RegionId } from './regions';

/**
 * Which regions the hero has been to. It only decides what the maps show: the rules of the game
 * never ask, so it lives beside the engine state, like the hero's position.
 */
export type DiscoveredRegions = readonly RegionId[];

/** The adventure starts in the forest, so there is no need to find it first. */
export const START_REGIONS: DiscoveredRegions = ['forgotten_forest'];

/**
 * The regions known once the hero stands at `p`, in the order they were found. Returns the same
 * list when there is nothing new, so nobody has to react to it.
 */
export function discoverAt(discovered: DiscoveredRegions, p: Vec2): DiscoveredRegions {
  const region = regionAt(p);
  return region === null || discovered.includes(region) ? discovered : [...discovered, region];
}
