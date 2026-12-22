import type { Vec2 } from '@tiny-realms/engine';
import { distance, smoothstep } from '../../scene/forest/geometry';
import { PATH_HALF_WIDTH, forestShade } from '../../scene/forest/layout';
import { worldPathDistance } from './paths';
import { REGIONS, type RegionId } from './regions';

/** The five regions and the woods between them. */
export type Area = RegionId | 'wilds';

/** How strongly each region shows at a point: 1 inside it, fading to 0 just outside its edge. */
const FADE_INSIDE = 1;
const FADE_OUTSIDE = 7;

export function regionWeight(id: RegionId, p: Vec2): number {
  const region = REGIONS.find((candidate) => candidate.id === id);
  if (!region) return 0;
  const { center, radius } = region;
  return 1 - smoothstep(radius - FADE_INSIDE, radius + FADE_OUTSIDE, distance(p, center));
}

/**
 * Picks the area whose look applies at `p`. `roll` in [0, 1) decides on the blurred edges, so
 * one kind of vegetation thins out into the next instead of stopping at a line.
 */
export function areaAt(p: Vec2, roll: number): Area {
  let left = roll;
  for (const { id } of REGIONS) {
    const weight = regionWeight(id, p);
    if (left < weight) return id;
    left -= weight;
  }
  return 'wilds';
}

const AREA_SHADE: Readonly<Record<Exclude<Area, 'forgotten_forest'>, number>> = {
  wilds: 0.68,
  birchford: 0.98,
  mirror_lake: 0.9,
  gloomfen: 0.5,
  greyridge: 0.8,
};

/** Where the old forest's own shading ends and that of the wider world has taken over. */
const FOREST_SHADE_START = 15;
const FOREST_SHADE_END = 26;

/**
 * Brightness multiplier for the ground and the vegetation. In the old forest it is exactly
 * `forestShade`; outside it each region has its own, a little brighter along the paths.
 */
export function worldShade(p: Vec2): number {
  const outside = smoothstep(FOREST_SHADE_START, FOREST_SHADE_END, Math.hypot(p.x, p.z));
  const forest = forestShade(p);
  if (outside === 0) return forest;
  let shade = AREA_SHADE.wilds;
  for (const { id } of REGIONS) {
    if (id !== 'forgotten_forest') {
      shade += (AREA_SHADE[id] - AREA_SHADE.wilds) * regionWeight(id, p);
    }
  }
  const nearPath = 1 - smoothstep(PATH_HALF_WIDTH, PATH_HALF_WIDTH + 4, worldPathDistance(p));
  return forest + (Math.min(1, shade + nearPath * 0.12) - forest) * outside;
}
