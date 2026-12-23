import { describe, expect, it } from 'vitest';
import { ARENA } from '../game/world/greyridge';
import { getRegion } from '../game/world/regions';
import { BRIDGE } from '../game/world/water';
import { CAMPFIRE_POSITION } from '../scene/forest/props';
import {
  CROSSFADE_SECONDS,
  SILENCE,
  ambienceAt,
  approachLevels,
  type AmbienceLevels,
} from './ambience';

const heard = (levels: AmbienceLevels) =>
  Object.entries(levels)
    .filter(([, level]) => level > 0.05)
    .map(([id]) => id)
    .sort();

describe('ambienceAt', () => {
  it('gives every place its own sound', () => {
    expect(heard(ambienceAt({ x: -5, z: 6 }))).toEqual(['forestAmbient']);
    expect(heard(ambienceAt(CAMPFIRE_POSITION))).toEqual(['campfireAmbient', 'forestAmbient']);
    expect(heard(ambienceAt(getRegion('birchford').center))).toEqual(['forestAmbient']);
    expect(heard(ambienceAt(getRegion('gloomfen').center))).toEqual(['nightAmbient']);
    expect(heard(ambienceAt(getRegion('mirror_lake').center))).toEqual(['riverAmbient']);
    expect(heard(ambienceAt(ARENA.center))).toEqual(['caveAmbient']);
    expect(ambienceAt({ x: -26, z: -40 }).windAmbient).toBeGreaterThan(0.5);
  });

  it('has the river in the woods beside it', () => {
    expect(heard(ambienceAt(BRIDGE.center))).toContain('riverAmbient');
  });

  it('never falls silent on the way, and never jumps', () => {
    const from = { x: 3, z: 3 };
    for (const id of ['birchford', 'mirror_lake', 'gloomfen', 'greyridge'] as const) {
      const to = getRegion(id).center;
      let before = ambienceAt(from);
      const steps = 400;
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const levels = ambienceAt({
          x: from.x + (to.x - from.x) * t,
          z: from.z + (to.z - from.z) * t,
        });
        expect(Math.max(...Object.values(levels))).toBeGreaterThan(0.6);
        for (const key of Object.keys(levels) as (keyof AmbienceLevels)[]) {
          expect(Math.abs(levels[key] - before[key])).toBeLessThan(0.3);
        }
        before = levels;
      }
    }
  });
});

describe('approachLevels', () => {
  const full: AmbienceLevels = { ...SILENCE, forestAmbient: 1 };

  it('takes the whole crossfade from silence to full, and stays there', () => {
    const half = approachLevels(SILENCE, full, CROSSFADE_SECONDS / 2);
    expect(half.forestAmbient).toBeCloseTo(0.5);
    const done = approachLevels(half, full, CROSSFADE_SECONDS);
    expect(done).toEqual(full);
    expect(approachLevels(done, full, 1)).toBe(done);
  });

  it('fades one out while the other comes in', () => {
    const night: AmbienceLevels = { ...SILENCE, nightAmbient: 1 };
    const between = approachLevels(full, night, CROSSFADE_SECONDS / 4);
    expect(between.forestAmbient).toBeCloseTo(0.75);
    expect(between.nightAmbient).toBeCloseTo(0.25);
  });
});
