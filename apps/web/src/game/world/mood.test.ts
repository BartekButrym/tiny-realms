import { describe, expect, it } from 'vitest';
import { MOODS, moodShares } from './mood';
import { PATHS } from './paths';
import { REGIONS } from './regions';

const total = (shares: object) =>
  Object.values(shares).reduce((sum: number, share: number) => sum + share, 0);

describe('moodShares', () => {
  it('is all of one region in its middle, and none of any in the woods', () => {
    // The middle of Greyridge is inside the mine, which has a mood of its own.
    for (const { id, center } of REGIONS) {
      expect(moodShares(center)[id === 'greyridge' ? 'mine' : id]).toBe(1);
    }
    expect(moodShares({ x: -24, z: -33 }).greyridge).toBeGreaterThan(0.8);
    expect(moodShares({ x: 0, z: 40 }).wilds).toBe(1);
  });

  it('changes little by little along every path', () => {
    for (const path of Object.values(PATHS)) {
      path.forEach((point, i) => {
        const shares = moodShares(point);
        expect(total(shares)).toBeCloseTo(1);
        const before = path[i - 1];
        if (!before) return;
        const step = Math.hypot(point.x - before.x, point.z - before.z);
        const earlier = moodShares(before);
        for (const { id } of REGIONS) {
          // At a sprint of 3.5 units/s this is at most about 0.9 per second.
          expect(Math.abs(shares[id] - earlier[id])).toBeLessThan(0.25 * step + 0.001);
        }
      });
    }
  });
});

describe('MOODS', () => {
  it('leaves the old forest as it was and gives the dangerous regions their own fog', () => {
    expect(MOODS.wilds).toBe(MOODS.forgotten_forest);
    const fogs = [MOODS.wilds, MOODS.gloomfen, MOODS.greyridge].map((mood) => mood.fog);
    expect(new Set(fogs).size).toBe(3);
    expect(MOODS.gloomfen.sunIntensity).toBeLessThan(MOODS.wilds.sunIntensity);
  });
});
