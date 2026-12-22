import type { Vec2 } from '@tiny-realms/engine';
import { createRandom, randomRange } from '../../scene/forest/random';
import type { PlacePlacement } from './placeModels';
import { LAKE, PIER, waterDistance } from './water';

/**
 * Mirror Lake (docs/EXPANSION.md, section 3): the fisherman's corner at the foot of the pier,
 * and rocks and reeds along the near shore. Everything stands on the +Z side of the water,
 * which is the one the paths lead to.
 */
export const MIRROR_LAKE_PLACEMENTS: readonly PlacePlacement[] = [
  { model: 'bench', x: 38.2, z: -18.4, rotation: 2.8 },
  { model: 'barrel', x: 39.5, z: -19.4, rotation: 0.4 },
  { model: 'crate', x: 40.2, z: -18.7, rotation: 0.2 },
  { model: 'crate', x: 37.1, z: -19.4, rotation: 0.9 },
  { model: 'bags', x: 40.1, z: -17.6, rotation: 1.2 },
  { model: 'lantern', x: 32.5, z: -19.3, rotation: Math.PI / 4 },
];

/** No trees here: the camera looks over this spot at the fisherman's corner. */
export const LAKE_CLEARING = { center: { x: 40.7, z: -17.6 }, radius: 1.3 } as const;

/** Where the crabs of the fisherman's quest are: between the crates and the water, where no tree hides them. */
export const CRAB_SPOT: Vec2 = { x: 41.1, z: -20.5 };

const onShore = (degrees: number, fromCentre: number): Vec2 => {
  const angle = (degrees * Math.PI) / 180;
  return {
    x: LAKE.center.x + Math.cos(angle) * fromCentre,
    z: LAKE.center.z + Math.sin(angle) * fromCentre,
  };
};

/** Rocks of the nature pack (variants 0 to 4); they block like all the others. */
export const SHORE_ROCKS: readonly (Vec2 & {
  readonly variant: number;
  readonly rotationY: number;
  readonly scale: number;
})[] = [
  { ...onShore(8, 9), variant: 1, rotationY: 0.4, scale: 0.9 },
  { ...onShore(16, 9.3), variant: 3, rotationY: 2.1, scale: 0.6 },
  { ...onShore(33, 8.9), variant: 4, rotationY: 1.2, scale: 0.7 },
  { ...onShore(41, 9.4), variant: 0, rotationY: 3.3, scale: 0.6 },
  { ...onShore(112, 8.9), variant: 2, rotationY: 0.9, scale: 0.8 },
  { ...onShore(121, 9.2), variant: 4, rotationY: 5, scale: 0.75 },
  { ...onShore(142, 8.9), variant: 1, rotationY: 2.7, scale: 0.8 },
  { ...onShore(156, 9.3), variant: 3, rotationY: 1.6, scale: 0.7 },
];

export type Reed = Vec2 & { readonly rotationY: number; readonly scale: number };

/** Where the reeds grow, in degrees around the lake; the pier (at 90) stays clear. */
const REED_BEDS = [
  [2, 30],
  [44, 66],
  [106, 134],
  [146, 172],
] as const;
const REEDS_PER_BED = 26;

/** Clumps of reeds in the shallows: only for the eye, as the water already blocks. */
export const REEDS: readonly Reed[] = (() => {
  const random = createRandom(9);
  return REED_BEDS.flatMap(([from, to]) =>
    Array.from({ length: REEDS_PER_BED }, () => ({
      ...onShore(randomRange(random, from, to), LAKE.radius - randomRange(random, 0.15, 1.1)),
      rotationY: randomRange(random, 0, Math.PI * 2),
      scale: randomRange(random, 0.75, 1.25),
    })),
  ).filter((reed) => waterDistance(reed) < -0.1);
})();

/** Between the planks and the water: where the fisherman stands, near the end of the pier. */
export const FISHING_SPOT: Vec2 = { x: PIER.x + 0.4, z: PIER.endZ + 1 };
