import { describe, expect, it } from 'vitest';
import {
  MINE_FREE,
  PLAYER_MOVEMENT,
  createActorMovement,
  isPositionFree,
  stepMovement,
  type CollisionMap,
  type Vec2,
} from '@tiny-realms/engine';
import { distance } from '../../scene/forest/geometry';
import { PLAYER_SPAWN } from '../forestMap';
import {
  ARENA,
  GREYRIDGE_PLACEMENTS,
  MINE_LINE,
  RIDGE_ROCKS,
  ROCK_SIZES,
  allowedHeight,
  ridgeSpaceDistance,
} from './greyridge';
import { PATHS } from './paths';
import { hidesTheMine } from './places';
import { withFlags } from '../../test/quests';
import {
  WORLD_COLLISION_MAP,
  WORLD_VEGETATION,
  activeInteractables,
  createWorldCollisionMap,
} from './worldMap';

const { radius } = PLAYER_MOVEMENT;
const DT = 1 / 60;
/** Over the bridge, and with the cyclops gone. */
const OPEN_MAP = createWorldCollisionMap('open', activeInteractables(withFlags(MINE_FREE)));

function walk(points: readonly Vec2[], map: CollisionMap): Vec2 {
  let hero = createActorMovement(PLAYER_SPAWN);
  for (const target of points) {
    for (let t = 0; t < 12 && distance(hero.position, target) > 0.15; t += DT) {
      const direction = { x: target.x - hero.position.x, z: target.z - hero.position.z };
      hero = stepMovement(hero, direction, DT, map, PLAYER_MOVEMENT, true);
    }
  }
  return hero.position;
}

describe('the way to the arena', () => {
  const way = [...PATHS.camp_mine, ...PATHS.mine_arena];

  it('leads from the camp to the middle of it when the bridge is open', () => {
    expect(distance(walk(way, OPEN_MAP), ARENA.center)).toBeLessThan(0.3);
  });

  it('ends at the river while the bridge is broken', () => {
    const beforeBridge = way.slice(
      0,
      way.findIndex((p) => p.z < -26),
    );
    const hero = walk([...beforeBridge, ARENA.center], WORLD_COLLISION_MAP);
    expect(ridgeSpaceDistance(hero)).toBeGreaterThan(5);
  });
});

describe('the walls', () => {
  it('have no gap: the only way in or out is the mouth of the canyon', () => {
    const step = 0.2;
    const seen = new Set<string>();
    const queue: Vec2[] = [ARENA.center];
    const leaks: Vec2[] = [];
    let atMouth = false;
    for (let p = queue.pop(); p; p = queue.pop()) {
      const key = `${Math.round(p.x / step)},${Math.round(p.z / step)}`;
      if (seen.has(key) || !isPositionFree(p, radius, OPEN_MAP)) continue;
      seen.add(key);
      // Small niches in the corners are fine; a unit further out the hero is through the wall.
      if (ridgeSpaceDistance(p) > 1) {
        // The canyon opens at about (-19.6, -33.9).
        if (distance(p, { x: -19.6, z: -33.9 }) < 3.5) atMouth = true;
        else leaks.push(p);
        continue;
      }
      queue.push({ x: p.x + step, z: p.z }, { x: p.x - step, z: p.z });
      queue.push({ x: p.x, z: p.z + step }, { x: p.x, z: p.z - step });
    }
    expect(leaks).toEqual([]);
    expect(atMouth).toBe(true);
    expect(seen.size).toBeGreaterThan(2000);
  });

  it('do not reach into the passage, and leave the arena free for a fight', () => {
    for (const rock of RIDGE_ROCKS) {
      expect(ridgeSpaceDistance(rock)).toBeGreaterThan(0.5);
    }
    for (const p of MINE_LINE) expect(isPositionFree(p, 1, OPEN_MAP)).toBe(true);
    for (let i = 0; i < 24; i += 1) {
      const angle = (i / 24) * Math.PI * 2;
      const p = {
        x: ARENA.center.x + Math.cos(angle) * 2.8,
        z: ARENA.center.z + Math.sin(angle) * 2.8,
      };
      expect(isPositionFree(p, radius, OPEN_MAP)).toBe(true);
    }
  });

  it('are cliffs up the screen, and low where the camera looks over them', () => {
    const heightOf = ({ variant, scale }: { variant: number; scale: number }) =>
      (ROCK_SIZES[variant]?.height ?? 0) * scale;
    for (const rock of RIDGE_ROCKS) {
      expect(heightOf(rock)).toBeLessThanOrEqual(allowedHeight(rock) + 0.001);
    }
    expect(RIDGE_ROCKS.filter((rock) => heightOf(rock) > 2.5).length).toBeGreaterThan(30);
    expect(RIDGE_ROCKS.length).toBeGreaterThan(80);
  });
});

describe('the mine', () => {
  it('has supports, carts and torches, and no tree in front of it', () => {
    const count = (model: string) => GREYRIDGE_PLACEMENTS.filter((p) => p.model === model).length;
    // Three over the rails, and the frame of the shaft.
    expect(count('timberSupport')).toBe(4);
    expect(count('mineCart')).toBeGreaterThan(0);
    expect(count('mineTorch')).toBeGreaterThan(4);
    const { pines, broadleaf, deadTrees, birches, maples } = WORLD_VEGETATION;
    for (const tree of [...pines, ...broadleaf, ...deadTrees, ...birches, ...maples]) {
      expect(hidesTheMine(tree, 6.5 * tree.scale)).toBe(false);
    }
  });
});
