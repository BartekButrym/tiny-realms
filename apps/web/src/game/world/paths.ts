import type { Vec2 } from '@tiny-realms/engine';
import { createPolylineField, sampleCatmullRom } from '../../scene/forest/geometry';
import { PATH_POINTS } from '../../scene/forest/layout';
import { getRegion } from './regions';
import { BRIDGE } from './water';

/** The paths between the regions (docs/EXPANSION.md, section 5). */
export type PathId =
  'camp_mine' | 'camp_birchford' | 'camp_gloomfen' | 'camp_mirror_lake' | 'birchford_mirror_lake';

const SAMPLES_PER_SEGMENT = 8;
const smooth = (points: readonly Vec2[]) => sampleCatmullRom(points, SAMPLES_PER_SEGMENT);

/** A point on the bridge's axis, `distance` from its middle towards the far bank. */
const onBridgeAxis = (distance: number): Vec2 => ({
  x: BRIDGE.center.x + BRIDGE.across.x * distance,
  z: BRIDGE.center.z + BRIDGE.across.z * distance,
});

const birchford = getRegion('birchford').center;

/**
 * Paths added around the old forest. Those from the camp start at the edge of the clearing:
 * its middle holds the campfire, the bench and the ranger. The mine path carries on from the
 * end of the old one, through the broken arch in the ruins' west wall. Mirror Lake's paths end
 * on the shore, as the middle of the region is water.
 */
const RUINS_TO_MINE = smooth([
  { x: -6.2, z: -6.9 },
  { x: -7.6, z: -6 },
  { x: -9.6, z: -5.95 },
  { x: -11.8, z: -7.4 },
  { x: -13, z: -12 },
  onBridgeAxis(-7),
  onBridgeAxis(-3),
  onBridgeAxis(3),
  onBridgeAxis(7),
  { x: -22, z: -36 },
  getRegion('greyridge').center,
]);
const CAMP_TO_BIRCHFORD = smooth([
  { x: 6.6, z: 4.1 },
  { x: 12, z: 7 },
  { x: 20, z: 13 },
  { x: 25, z: 21 },
  birchford,
]);
const CAMP_TO_GLOOMFEN = smooth([
  { x: 0.8, z: 6.4 },
  { x: -3, z: 11 },
  { x: -11, z: 16 },
  { x: -20, z: 24 },
  getRegion('gloomfen').center,
]);
const CAMP_TO_MIRROR_LAKE = smooth([
  { x: 7, z: 1 },
  { x: 14, z: -3 },
  { x: 21, z: -10 },
  { x: 28, z: -14.5 },
  { x: 32.5, z: -18 },
]);
const BIRCHFORD_TO_MIRROR_LAKE = smooth([
  birchford,
  { x: 36, z: 14 },
  { x: 33, z: 3 },
  { x: 38, z: -8 },
  { x: 36, z: -17.8 },
]);

/** The hero's whole way along each path, in walking order. */
export const PATHS: Readonly<Record<PathId, readonly Vec2[]>> = {
  camp_mine: [...PATH_POINTS, ...RUINS_TO_MINE.slice(1)],
  camp_birchford: CAMP_TO_BIRCHFORD,
  camp_gloomfen: CAMP_TO_GLOOMFEN,
  camp_mirror_lake: CAMP_TO_MIRROR_LAKE,
  birchford_mirror_lake: BIRCHFORD_TO_MIRROR_LAKE,
};

/** How far from a path the distances below are exact; further away they return this. */
const PATH_REACH = 6;

/** Distance to the middle of the nearest path, at most `PATH_REACH`. */
export const worldPathDistance = createPolylineField(Object.values(PATHS), PATH_REACH);

/** The same for the paths added around the old forest only, to clear them of its trees. */
export const newPathDistance = createPolylineField(
  [
    RUINS_TO_MINE,
    CAMP_TO_BIRCHFORD,
    CAMP_TO_GLOOMFEN,
    CAMP_TO_MIRROR_LAKE,
    BIRCHFORD_TO_MIRROR_LAKE,
  ],
  PATH_REACH,
);
