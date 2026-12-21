import { describe, expect, it } from 'vitest';
import {
  FOREST_HALF_SIZE,
  PATH_HALF_WIDTH,
  clearingDistance,
  forestShade,
  generateForestLayout,
  pathDistance,
  ruinsDistance,
  type ForestLayout,
  type VariantCounts,
} from './layout';

const COUNTS: VariantCounts = {
  pines: 5,
  broadleaf: 5,
  deadTrees: 10,
  rocks: 5,
  bushes: 3,
  grass: 2,
  flowers: 5,
};

const layout = generateForestLayout(COUNTS);
const trees = [...layout.pines, ...layout.broadleaf, ...layout.deadTrees];

describe('generateForestLayout', () => {
  it('is deterministic for the same seed', () => {
    expect(generateForestLayout(COUNTS)).toEqual(layout);
  });

  it('produces a different layout for a different seed', () => {
    expect(generateForestLayout(COUNTS, 1)).not.toEqual(layout);
  });

  it('fills every vegetation category', () => {
    for (const [category, placements] of Object.entries(layout)) {
      expect(placements.length, category).toBeGreaterThan(0);
    }
    expect(layout.pines.length).toBeGreaterThan(layout.broadleaf.length);
  });

  it('keeps trees out of the clearing, the path and the ruins site', () => {
    for (const tree of trees) {
      expect(clearingDistance(tree)).toBeGreaterThanOrEqual(1);
      expect(pathDistance(tree)).toBeGreaterThanOrEqual(PATH_HALF_WIDTH + 1.1);
      expect(ruinsDistance(tree)).toBeGreaterThanOrEqual(0.4);
    }
  });

  it('keeps the path walkable (no rocks, bushes or trees on it)', () => {
    for (const item of [...trees, ...layout.rocks, ...layout.bushes]) {
      expect(pathDistance(item)).toBeGreaterThan(PATH_HALF_WIDTH);
    }
  });

  it('places flowers only inside the clearing', () => {
    for (const flower of layout.flowers) {
      expect(clearingDistance(flower)).toBeLessThan(0);
    }
  });

  it('keeps all placements inside the forest bounds with valid variants', () => {
    for (const [category, placements] of Object.entries(layout) as [
      keyof ForestLayout,
      ForestLayout[keyof ForestLayout],
    ][]) {
      for (const p of placements) {
        expect(Math.abs(p.x)).toBeLessThanOrEqual(FOREST_HALF_SIZE + 1);
        expect(Math.abs(p.z)).toBeLessThanOrEqual(FOREST_HALF_SIZE + 1);
        expect(Number.isInteger(p.variant)).toBe(true);
        expect(p.variant).toBeGreaterThanOrEqual(0);
        expect(p.variant).toBeLessThan(COUNTS[category]);
      }
    }
  });
});

describe('forestShade', () => {
  it('is brightest on the clearing and darker deep in the forest', () => {
    const clearing = forestShade({ x: 3, z: 3 });
    const deepForest = forestShade({ x: 18, z: -18 });
    expect(clearing).toBe(1);
    expect(deepForest).toBeLessThan(0.6);
    expect(deepForest).toBeGreaterThan(0.3);
  });
});
