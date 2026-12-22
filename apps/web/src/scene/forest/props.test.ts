import { describe, expect, it } from 'vitest';
import { PLAYER_MOVEMENT, isPositionFree } from '@tiny-realms/engine';
import { PLAYER_SPAWN } from '../../game/forestMap';
import { WORLD_COLLISION_MAP } from '../../game/world/worldMap';
import { WORLD_INTERACTABLES } from '../../game/interactables';
import { PATH_HALF_WIDTH, PATH_POINTS, RUINS_SITE } from './layout';
import { CAMPFIRE_POSITION, PROP_PLACEMENTS, isUnderProp, propObstacles } from './props';

const obstacles = propObstacles(PROP_PLACEMENTS);
const distance = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);

describe('camp and ruins props', () => {
  it('turns a wall into a row of circles along its length', () => {
    const [straight] = propObstacles([{ prop: 'wall', x: 0, z: 0, rotation: 0, scale: 1 }]);
    const turned = propObstacles([{ prop: 'wall', x: 0, z: 0, rotation: Math.PI / 2, scale: 1 }]);
    expect(straight).toMatchObject({ x: -0.75, z: -0.1 });
    // A quarter turn runs the wall along Z instead.
    expect(turned[0]?.x).toBeCloseTo(-0.1);
    expect(turned[0]?.z).toBeCloseTo(0.75);
  });

  it('blocks the hero at the campfire and the ruins walls', () => {
    expect(isPositionFree(CAMPFIRE_POSITION, PLAYER_MOVEMENT.radius, WORLD_COLLISION_MAP)).toBe(
      false,
    );
    expect(isPositionFree({ x: -8.25, z: -9.6 }, PLAYER_MOVEMENT.radius, WORLD_COLLISION_MAP)).toBe(
      false,
    );
  });

  it('keeps clear of the path, the spawn and every character or chest', () => {
    for (const o of obstacles) {
      for (const point of PATH_POINTS) {
        expect(distance(o, point) - o.radius, JSON.stringify(o)).toBeGreaterThan(
          PATH_HALF_WIDTH * 0.5,
        );
      }
      expect(distance(o, PLAYER_SPAWN) - o.radius).toBeGreaterThan(PLAYER_MOVEMENT.radius);
      for (const object of WORLD_INTERACTABLES) {
        // The campfire is one of these props itself.
        if (object.id === 'campfire') continue;
        expect(
          distance(o, object.position) - o.radius - object.collisionRadius,
          `${object.id} ${JSON.stringify(o)}`,
        ).toBeGreaterThan(PLAYER_MOVEMENT.radius * 2);
      }
    }
  });

  it('builds the ruins on the ruins site', () => {
    const camp = new Set(['campfire', 'bench', 'stumpAxe', 'signpost']);
    const ruins = PROP_PLACEMENTS.filter((p) => !camp.has(p.prop));
    for (const p of ruins) {
      expect(distance(p, RUINS_SITE.center)).toBeLessThan(RUINS_SITE.radius + 0.6);
    }
  });

  it('keeps grass off the ruined floor and out of the campfire', () => {
    expect(isUnderProp({ x: -7.6, z: -7.6 })).toBe(true);
    expect(isUnderProp(CAMPFIRE_POSITION)).toBe(true);
    expect(isUnderProp({ x: 0, z: 8 })).toBe(false);
  });
});
