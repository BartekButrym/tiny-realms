import { describe, expect, it } from 'vitest';
import { START_REGIONS, discoverAt } from './discovery';
import { REGIONS, getRegion } from './regions';

describe('discoverAt', () => {
  it('adds each region once, in the order they are found', () => {
    const fen = getRegion('gloomfen').center;
    const once = discoverAt(START_REGIONS, fen);
    expect(once).toEqual(['forgotten_forest', 'gloomfen']);
    // The very same list: walking on inside the region changes nothing.
    expect(discoverAt(once, { x: fen.x + 1, z: fen.z })).toBe(once);
    expect(discoverAt(once, getRegion('forgotten_forest').center)).toBe(once);
  });

  it('finds nothing in the woods between the regions', () => {
    expect(discoverAt(START_REGIONS, { x: 18, z: 0 })).toBe(START_REGIONS);
  });

  it('can find every region', () => {
    const all = REGIONS.reduce((found, { center }) => discoverAt(found, center), START_REGIONS);
    expect([...all].sort()).toEqual(REGIONS.map(({ id }) => id).sort());
  });
});
