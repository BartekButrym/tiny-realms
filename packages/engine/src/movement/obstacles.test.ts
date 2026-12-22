import { describe, expect, it } from 'vitest';
import { PLAYER_MOVEMENT } from './config';
import { createCollisionMap, nearbyObstacles } from './grid';
import { createActorMovement, isPositionFree, stepMovement } from './movement';
import { distanceToObstacle, obstacleBounds, pushOut } from './obstacles';
import type { Bounds, CollisionMap, Obstacle, Vec2 } from './types';

const BOUNDS: Bounds = { minX: -30, maxX: 30, minZ: -30, maxZ: 30 };
const { radius } = PLAYER_MOVEMENT;

/** Small deterministic generator, enough to scatter test data. */
function createRandom(seed: number) {
  let state = seed;
  return (min: number, max: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return min + (state / 4294967296) * (max - min);
  };
}

function scatterObstacles(count: number, seed: number): Obstacle[] {
  const random = createRandom(seed);
  return Array.from({ length: count }, (_, i): Obstacle => {
    const x = random(-31, 31);
    const z = random(-31, 31);
    if (i % 3 === 0) return { x, z, radius: random(0.2, 1.5) };
    if (i % 3 === 1) {
      const b = { x: x + random(-8, 8), z: z + random(-8, 8) };
      return { kind: 'capsule', a: { x, z }, b, radius: random(0.2, 1) };
    }
    const rotation = random(-Math.PI, Math.PI);
    return { kind: 'box', x, z, halfX: random(0.1, 3), halfZ: random(0.1, 3), rotation };
  });
}

const wall: Obstacle = { kind: 'box', x: 3, z: 0, halfX: 0.1, halfZ: 4, rotation: 0 };
const log: Obstacle = {
  kind: 'capsule',
  a: { x: 3, z: -4 },
  b: { x: 3, z: 4 },
  radius: 0.1,
};

function sprint(map: CollisionMap, from: Vec2, direction: Vec2, seconds: number, dt: number) {
  let actor = createActorMovement(from);
  for (let t = 0; t < seconds; t += dt) {
    actor = stepMovement(actor, direction, dt, map, PLAYER_MOVEMENT, true);
    expect(isPositionFree(actor.position, radius, map)).toBe(true);
  }
  return actor;
}

describe('obstacle shapes', () => {
  it('measures the distance to the edge of each shape', () => {
    expect(distanceToObstacle({ x: 0, z: 0, radius: 1 }, 3, 0)).toBeCloseTo(2);
    expect(distanceToObstacle(log, 5, 1)).toBeCloseTo(1.9);
    expect(distanceToObstacle(log, 3, 6)).toBeCloseTo(1.9);
    expect(distanceToObstacle(wall, 3.6, 0)).toBeCloseTo(0.5);
    // Off a corner: 3 along x and 4 along z.
    expect(distanceToObstacle(wall, 6.1, 8)).toBeCloseTo(5);
    expect(distanceToObstacle(wall, 3, 0)).toBeLessThan(0);
  });

  it('turns a box the way Three.js turns a model', () => {
    // rotation.y = +90 degrees takes the local +X end to -Z.
    const turned: Obstacle = { ...wall, x: 0, halfX: 4, halfZ: 0.1, rotation: Math.PI / 4 };
    const along = Math.SQRT1_2 * 3.5;
    expect(distanceToObstacle(turned, along, -along)).toBeLessThan(0);
    expect(distanceToObstacle(turned, along, along)).toBeGreaterThan(3);
  });

  it('pushes a circle out to exactly touch the obstacle, even from its centre', () => {
    const random = createRandom(5);
    for (const obstacle of scatterObstacles(300, 11)) {
      const box = obstacleBounds(obstacle);
      const centre = { x: (box.minX + box.maxX) / 2, z: (box.minZ + box.maxZ) / 2 };
      const near = { x: random(box.minX, box.maxX), z: random(box.minZ, box.maxZ) };
      for (const p of [centre, near]) {
        const pushed = pushOut(obstacle, p.x, p.z, radius);
        const distance = distanceToObstacle(obstacle, p.x, p.z);
        if (distance >= radius) expect(pushed).toBeNull();
        else expect(distanceToObstacle(obstacle, pushed!.x, pushed!.z)).toBeCloseTo(radius, 6);
      }
    }
  });
});

describe('sprinting', () => {
  it('is 1.6 times faster than walking and is reported while travelling', () => {
    const open: CollisionMap = { bounds: BOUNDS, obstacles: [] };
    const actor = sprint(open, { x: 0, z: 0 }, { x: 1, z: 0 }, 0.999, 1 / 60);
    expect(actor.position.x).toBeCloseTo(3.52, 5);
    expect(actor.sprinting).toBe(true);
    const stopped = stepMovement(actor, { x: 0, z: 0 }, 1 / 60, open, PLAYER_MOVEMENT, true);
    expect(stopped).toMatchObject({ moving: false, sprinting: false });
  });

  it.each([
    ['thin wall', wall],
    ['thin capsule', log],
  ])('never tunnels through a %s, whatever the angle and the frame time', (_, obstacle) => {
    const map = createCollisionMap(BOUNDS, [obstacle]);
    for (const dt of [1 / 144, 1 / 60, 1 / 30, 0.1]) {
      for (let angle = -60; angle <= 60; angle += 5) {
        const radians = (angle * Math.PI) / 180;
        const direction = { x: Math.cos(radians), z: Math.sin(radians) };
        // Short enough not to slide past the end of the obstacle.
        const actor = sprint(map, { x: 1, z: 0 }, direction, 1.2, dt);
        expect(actor.position.x, `${angle} degrees, ${dt} s`).toBeLessThan(3);
      }
    }
  });

  it('slides along a wall and a capsule', () => {
    for (const obstacle of [wall, log]) {
      const map = createCollisionMap(BOUNDS, [obstacle]);
      const actor = sprint(map, { x: 2.5, z: -3 }, { x: 1, z: 1 }, 1, 1 / 60);
      expect(actor.position.x).toBeCloseTo(2.6, 2);
      expect(actor.position.z).toBeGreaterThan(-1);
      expect(actor.moving).toBe(true);
    }
  });

  it('is stopped by a bent chain of capsules', () => {
    const points = [-20, -10, 0, 10, 20].map((z, i) => ({ x: i % 2 === 0 ? 4 : 7, z }));
    const river = points.slice(1).map((b, i): Obstacle => {
      return { kind: 'capsule', a: points[i] ?? b, b, radius: 1 };
    });
    const map = createCollisionMap(BOUNDS, river);
    for (let angle = -50; angle <= 50; angle += 5) {
      const direction = { x: 1, z: Math.tan((angle * Math.PI) / 180) };
      const actor = sprint(map, { x: 0, z: 0 }, direction, 4, 1 / 30);
      expect(actor.position.x, `${angle} degrees`).toBeLessThan(7);
    }
  });
});

describe('the obstacle grid', () => {
  const obstacles = scatterObstacles(400, 42);
  const indexed = createCollisionMap(BOUNDS, obstacles);
  const scanned: CollisionMap = { bounds: BOUNDS, obstacles };

  it('agrees with a full scan on 20000 random positions', () => {
    const random = createRandom(1);
    let free = 0;
    for (let i = 0; i < 20000; i += 1) {
      const p = { x: random(-32, 32), z: random(-32, 32) };
      const expected = isPositionFree(p, radius, scanned);
      free += Number(expected);
      if (isPositionFree(p, radius, indexed) !== expected) expect.fail(JSON.stringify(p));
    }
    // The data has to exercise both answers.
    expect(free).toBeGreaterThan(1000);
    expect(free).toBeLessThan(19000);
  });

  it('gives exactly the same steps as a full scan', () => {
    const random = createRandom(2);
    let collisions = 0;
    for (let i = 0; i < 20000; i += 1) {
      const actor = createActorMovement({ x: random(-30, 30), z: random(-30, 30) });
      const direction = { x: random(-1, 1), z: random(-1, 1) };
      const dt = random(0.001, 0.1);
      const expected = stepMovement(actor, direction, dt, scanned, PLAYER_MOVEMENT, true);
      collisions += Number(!isPositionFree(actor.position, radius, scanned));
      expect(stepMovement(actor, direction, dt, indexed, PLAYER_MOVEMENT, true)).toEqual(expected);
    }
    expect(collisions).toBeGreaterThan(1000);
  });

  it('looks at a small part of the obstacles', () => {
    const lengths = indexed.grid!.cells.map((cell) => cell.length);
    expect(Math.max(...lengths)).toBeLessThan(obstacles.length / 10);
  });

  it('is not used for another obstacle list or an actor that is too large', () => {
    expect(nearbyObstacles({ ...indexed, obstacles: [] }, 0, 0, radius)).toBeNull();
    expect(nearbyObstacles(indexed, 0, 0, 5)).toBeNull();
    expect(nearbyObstacles(indexed, 0, 0, radius)).not.toBeNull();
  });
});
