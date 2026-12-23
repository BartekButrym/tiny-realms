import type { Vec2 } from '@tiny-realms/engine';
import { moodShares } from '../game/world/mood';
import { waterDistance } from '../game/world/water';
import { CAMPFIRE_POSITION } from '../scene/forest/props';
import { distance, smoothstep } from '../scene/forest/geometry';
import type { AmbienceId } from './sounds';

/**
 * What a place sounds like. Pure: `useGameAudio` asks where the hero is and lets the loops follow.
 * The land fades with its light (`moodShares`); the water and the fire are heard on top of it, from
 * close by.
 */
export type AmbienceLevels = Readonly<Record<AmbienceId, number>>;

export const SILENCE: AmbienceLevels = {
  forestAmbient: 0,
  riverAmbient: 0,
  nightAmbient: 0,
  windAmbient: 0,
  caveAmbient: 0,
  campfireAmbient: 0,
};

/** The river is heard up to this far from its edge, and in full right beside it. */
const RIVER_REACH = 5.5;
/** The same for the fire, from its middle. */
const FIRE_REACH = 7;
const FIRE_CLOSE = 1.5;

/** Seconds from silence to the full level, also after a jump from one place to another. */
export const CROSSFADE_SECONDS = 2;

/** The square root keeps two sounds that fade into each other as loud as each of them alone. */
const loudness = (share: number) => Math.sqrt(Math.min(1, Math.max(0, share)));

/** How loud every loop is where the hero stands, from 0 to 1. */
export function ambienceAt(p: Vec2): AmbienceLevels {
  const shares = moodShares(p);
  const byTheWater = 1 - smoothstep(0, RIVER_REACH, waterDistance(p));
  const byTheFire = 1 - smoothstep(FIRE_CLOSE, FIRE_REACH, distance(p, CAMPFIRE_POSITION));
  return {
    forestAmbient: loudness(shares.wilds + shares.forgotten_forest + shares.birchford),
    // Inside the mine the rock keeps the river out.
    riverAmbient: loudness(Math.max(shares.mirror_lake, byTheWater * (1 - shares.mine))),
    nightAmbient: loudness(shares.gloomfen),
    windAmbient: loudness(shares.greyridge),
    caveAmbient: loudness(shares.mine),
    campfireAmbient: loudness(byTheFire),
  };
}

/** The levels a moment later, on their way to `target`; the same object once they are there. */
export function approachLevels(
  current: AmbienceLevels,
  target: AmbienceLevels,
  seconds: number,
): AmbienceLevels {
  const step = seconds / CROSSFADE_SECONDS;
  let changed = false;
  const next: Record<AmbienceId, number> = { ...current };
  for (const id of Object.keys(current) as AmbienceId[]) {
    const way = target[id] - current[id];
    if (way === 0) continue;
    next[id] = Math.abs(way) <= step ? target[id] : current[id] + Math.sign(way) * step;
    changed = true;
  }
  return changed ? next : current;
}
