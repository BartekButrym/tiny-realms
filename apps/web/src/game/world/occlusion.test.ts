import { describe, expect, it } from 'vitest';
import { PLAYER_MOVEMENT, isPositionFree } from '@tiny-realms/engine';
import { VILLAGERS } from '../interactables';
import { SQUARE, VILLAGE_BUILDINGS } from './birchford';
import { isHiddenBy } from './occlusion';
import type { PlacePlacement } from './placeModels';
import { PLACE_PLACEMENTS } from './places';
import { WORLD_COLLISION_MAP } from './worldMap';

const house: PlacePlacement = { model: 'house1', x: 0, z: 0, rotation: 0 };

describe('isHiddenBy', () => {
  it('hides the hero behind a building, seen from the camera at +X/+Z', () => {
    expect(isHiddenBy(house, { x: -2.2, z: -2.2 })).toBe(true);
    expect(isHiddenBy(house, { x: -3, z: 0 })).toBe(true);
    expect(isHiddenBy(house, { x: 0, z: -3 })).toBe(true);
  });

  it('leaves the building alone when the hero is in front of it, beside it or far behind', () => {
    expect(isHiddenBy(house, { x: 2.4, z: 2.4 })).toBe(false);
    expect(isHiddenBy(house, { x: 0.1, z: 2.5 })).toBe(false);
    expect(isHiddenBy(house, { x: -5, z: 5 })).toBe(false);
    expect(isHiddenBy(house, { x: -9.5, z: -9.5 })).toBe(false);
  });

  it('follows the rotation of the building', () => {
    const stable: PlacePlacement = { model: 'stable', x: 0, z: 0, rotation: 0 };
    // The long wing reaches along -X, and along +Z after a quarter turn.
    const behindWing = { x: -7, z: -3.2 };
    expect(isHiddenBy(stable, behindWing)).toBe(true);
    const turned = { ...stable, rotation: Math.PI / 2 };
    expect(isHiddenBy(turned, behindWing)).toBe(false);
    expect(isHiddenBy(turned, { x: -3, z: 5.5 })).toBe(true);
  });

  it('never needs low props to fade', () => {
    expect(isHiddenBy({ ...house, model: 'fence' }, { x: -0.5, z: -0.5 })).toBe(false);
  });
});

describe('seeing people in Birchford', () => {
  it('no building hides a villager', () => {
    for (const { id, position } of VILLAGERS) {
      for (const placement of PLACE_PLACEMENTS) {
        expect(isHiddenBy(placement, position), `${id} behind ${placement.model}`).toBe(false);
      }
    }
  });

  it('no house hides the square, only the well and the market stand hide a part of it', () => {
    let free = 0;
    for (let x = -SQUARE.radius; x <= SQUARE.radius; x += 0.25) {
      for (let z = -SQUARE.radius; z <= SQUARE.radius; z += 0.25) {
        const p = { x: SQUARE.center.x + x, z: SQUARE.center.z + z };
        if (Math.hypot(x, z) > SQUARE.radius) continue;
        if (!isPositionFree(p, PLAYER_MOVEMENT.radius, WORLD_COLLISION_MAP)) continue;
        free += 1;
        expect(VILLAGE_BUILDINGS.some((placement) => isHiddenBy(placement, p))).toBe(false);
      }
    }
    expect(free).toBeGreaterThan(500);
  });
});
