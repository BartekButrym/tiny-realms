import { describe, expect, it } from 'vitest';
import { facingFromDirection } from '@tiny-realms/engine';
import { MAP_BUILDINGS, MAP_HALF_HEIGHT, MAP_HALF_WIDTH, mapHeading, mapPoint } from './minimap';
import { REGIONS, WORLD_HALF_SIZE, getRegion, regionAt } from './regions';

describe('mapPoint', () => {
  it('turns the world as the camera does: -X/-Z is up, +X/-Z is to the right', () => {
    expect(mapPoint({ x: 0, z: 0 })).toEqual({ x: 0, y: 0 });
    const up = mapPoint({ x: -10, z: -10 });
    expect(up.x).toBeCloseTo(0);
    expect(up.y).toBeLessThan(0);
    const right = mapPoint({ x: 10, z: -10 });
    expect(right.x).toBeGreaterThan(0);
    expect(right.y).toBeCloseTo(0);
  });

  it('fits the corners of the world exactly', () => {
    const edge = WORLD_HALF_SIZE;
    expect(mapPoint({ x: edge, z: -edge }).x).toBeCloseTo(MAP_HALF_WIDTH);
    expect(mapPoint({ x: edge, z: edge }).y).toBeCloseTo(MAP_HALF_HEIGHT);
  });
});

describe('mapHeading', () => {
  it.each([
    ['up', { x: -1, z: -1 }, 0],
    ['right', { x: 1, z: -1 }, Math.PI / 2],
    ['left', { x: -1, z: 1 }, -Math.PI / 2],
  ] as const)('points %s for a hero walking that way on the screen', (_, direction, turn) => {
    expect(mapHeading(facingFromDirection(direction))).toBeCloseTo(turn);
  });

  it('points down for a hero walking towards the camera', () => {
    expect(Math.abs(mapHeading(facingFromDirection({ x: 1, z: 1 })))).toBeCloseTo(Math.PI);
  });
});

describe('regionAt', () => {
  it('knows the middle of every region and the woods between them', () => {
    for (const { id, center } of REGIONS) expect(regionAt(center)).toBe(id);
    expect(regionAt({ x: 18, z: 0 })).toBeNull();
  });
});

describe('MAP_BUILDINGS', () => {
  it('draws the houses inside Birchford', () => {
    const { center } = getRegion('birchford');
    expect(MAP_BUILDINGS).toHaveLength(6);
    for (const corner of MAP_BUILDINGS.flat()) {
      expect(Math.hypot(corner.x - center.x, corner.z - center.z)).toBeLessThan(20);
    }
  });
});
