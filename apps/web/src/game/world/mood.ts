import type { Vec2 } from '@tiny-realms/engine';
import { smoothstep } from '../../scene/forest/geometry';
import { mineDistance } from './greyridge';
import { regionWeight } from './look';
import { REGIONS, type RegionId } from './regions';

/** The light and the air of a place. Colours are sRGB hex. */
export type Mood = {
  /** The far end of the view fades into this colour; it is also what lies behind the world. */
  readonly fog: string;
  /** Where the fog starts and where it is complete, in units from the camera. */
  readonly fogNear: number;
  readonly fogFar: number;
  /** The soft light from above, and what the ground throws back. */
  readonly sky: string;
  readonly bounce: string;
  readonly skyIntensity: number;
  readonly sun: string;
  readonly sunIntensity: number;
};

/**
 * The ground in the middle of the screen is 40 units from the camera, at its top edge about 49 and
 * at its bottom edge about 31: a fog that starts before 40 also lies over the hero.
 */
const FOREST: Mood = {
  fog: '#1b2620',
  fogNear: 44,
  fogFar: 72,
  sky: '#a9c4e6',
  bounce: '#26301f',
  skyIntensity: 1.1,
  sun: '#ffe9c8',
  sunIntensity: 2.1,
};

/** The mine is a place of its own inside Greyridge. */
export type MoodId = RegionId | 'wilds' | 'mine';

export const MOODS: Readonly<Record<MoodId, Mood>> = {
  wilds: FOREST,
  forgotten_forest: FOREST,
  // Late, golden light.
  birchford: { ...FOREST, fog: '#2b2a1b', sun: '#ffdfa8', sunIntensity: 2.25 },
  // Clear air and a wide sky.
  mirror_lake: { ...FOREST, fog: '#1d2c2f', sky: '#b6d4f0', sun: '#fff0d6' },
  // Cold mist over everything, and a sun that hardly comes through.
  gloomfen: {
    fog: '#4b5f58',
    fogNear: 25,
    fogFar: 62,
    sky: '#8fb3b0',
    bounce: '#3a4438',
    skyIntensity: 1.9,
    sun: '#bcd3cc',
    sunIntensity: 1.6,
  },
  // Thin, grey mountain light.
  greyridge: {
    fog: '#3b4049',
    fogNear: 40,
    fogFar: 70,
    sky: '#b3c0d4',
    bounce: '#3a3834',
    skyIntensity: 1.05,
    sun: '#eae8ec',
    sunIntensity: 1.75,
  },
  // Between high walls: dusk, so that the torches show.
  mine: {
    fog: '#2a2620',
    fogNear: 40,
    fogFar: 64,
    sky: '#8790a8',
    bounce: '#5a4838',
    skyIntensity: 2,
    sun: '#dccab2',
    sunIntensity: 1.5,
  },
};

/** How far from the mine's edge its dusk begins, and how far inside it is complete. */
const DUSK_OUTSIDE = 5.5;
const DUSK_INSIDE = 1.5;

/**
 * How much of each mood there is at `p`; the shares add up to 1. The regions fade over the same
 * distance as their ground does, so the light turns with the land.
 */
export function moodShares(p: Vec2): Readonly<Record<MoodId, number>> {
  const shares: Record<MoodId, number> = {
    wilds: 0,
    forgotten_forest: 0,
    birchford: 0,
    mirror_lake: 0,
    gloomfen: 0,
    greyridge: 0,
    mine: 1 - smoothstep(-DUSK_INSIDE, DUSK_OUTSIDE, mineDistance(p)),
  };
  let left = 1 - shares.mine;
  for (const { id } of REGIONS) {
    shares[id] = Math.min(left, regionWeight(id, p) * (1 - shares.mine));
    left -= shares[id];
  }
  shares.wilds = left;
  return shares;
}
