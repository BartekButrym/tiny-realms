import { describe, expect, it } from 'vitest';
import {
  MAX_STEP_SECONDS,
  createActorMovement,
  facingFromDirection,
  isPositionFree,
  nearestFreePosition,
  stepMovement,
} from './movement';
import type { CollisionMap, MovementConfig, Vec2 } from './types';

const CONFIG: MovementConfig = { speed: 2, sprintFactor: 1.6, radius: 0.3 };
const OPEN_MAP: CollisionMap = {
  bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
  obstacles: [],
};

/** Simulates `seconds` of holding one direction at 60 fps. */
function walk(map: CollisionMap, from: Vec2, direction: Vec2, seconds: number) {
  let actor = createActorMovement(from);
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i += 1) {
    actor = stepMovement(actor, direction, 1 / 60, map, CONFIG);
  }
  return actor;
}

describe('stepMovement on an open map', () => {
  const directions: [string, Vec2][] = [
    ['+X', { x: 1, z: 0 }],
    ['-X', { x: -1, z: 0 }],
    ['+Z', { x: 0, z: 1 }],
    ['-Z', { x: 0, z: -1 }],
    ['diagonal', { x: 1, z: -1 }],
  ];

  it.each(directions)('moves %s at the configured speed', (_, direction) => {
    const actor = walk(OPEN_MAP, { x: 0, z: 0 }, direction, 1);
    const length = Math.hypot(direction.x, direction.z);
    expect(actor.position.x).toBeCloseTo((direction.x / length) * CONFIG.speed, 5);
    expect(actor.position.z).toBeCloseTo((direction.z / length) * CONFIG.speed, 5);
    expect(actor.moving).toBe(true);
  });

  it('normalises the direction, so diagonals are not faster', () => {
    const actor = stepMovement(
      createActorMovement({ x: 0, z: 0 }),
      { x: 5, z: 5 },
      0.05,
      OPEN_MAP,
      CONFIG,
    );
    expect(Math.hypot(actor.position.x, actor.position.z)).toBeCloseTo(CONFIG.speed * 0.05, 6);
  });

  it('faces the movement direction', () => {
    const east = stepMovement(
      createActorMovement({ x: 0, z: 0 }),
      { x: 1, z: 0 },
      0.016,
      OPEN_MAP,
      CONFIG,
    );
    expect(east.facing).toBeCloseTo(Math.PI / 2);
    const north = stepMovement(
      createActorMovement({ x: 0, z: 0 }),
      { x: 0, z: -1 },
      0.016,
      OPEN_MAP,
      CONFIG,
    );
    expect(Math.abs(north.facing)).toBeCloseTo(Math.PI);
  });

  it('stops and keeps its facing when there is no input', () => {
    const walking = stepMovement(
      createActorMovement({ x: 0, z: 0 }),
      { x: 1, z: 0 },
      0.016,
      OPEN_MAP,
      CONFIG,
    );
    const stopped = stepMovement(walking, { x: 0, z: 0 }, 0.016, OPEN_MAP, CONFIG);
    expect(stopped.moving).toBe(false);
    expect(stopped.position).toEqual(walking.position);
    expect(stopped.facing).toBe(walking.facing);
  });

  it('returns the same object while idle, so subscribers are not notified', () => {
    const idle = createActorMovement({ x: 1, z: 1 });
    expect(stepMovement(idle, { x: 0, z: 0 }, 0.016, OPEN_MAP, CONFIG)).toBe(idle);
  });

  it('caps very long frames', () => {
    const actor = stepMovement(
      createActorMovement({ x: 0, z: 0 }),
      { x: 1, z: 0 },
      5,
      OPEN_MAP,
      CONFIG,
    );
    expect(actor.position.x).toBeCloseTo(CONFIG.speed * MAX_STEP_SECONDS);
  });

  it('is frame-rate independent', () => {
    const at30 = (() => {
      let actor = createActorMovement({ x: 0, z: 0 });
      for (let i = 0; i < 30; i += 1)
        actor = stepMovement(actor, { x: 0, z: 1 }, 1 / 30, OPEN_MAP, CONFIG);
      return actor;
    })();
    const at144 = (() => {
      let actor = createActorMovement({ x: 0, z: 0 });
      for (let i = 0; i < 144; i += 1)
        actor = stepMovement(actor, { x: 0, z: 1 }, 1 / 144, OPEN_MAP, CONFIG);
      return actor;
    })();
    expect(at30.position.z).toBeCloseTo(at144.position.z, 6);
  });
});

describe('stepMovement bounds', () => {
  it('keeps the whole actor circle inside the map', () => {
    const actor = walk(OPEN_MAP, { x: 9, z: 0 }, { x: 1, z: 0 }, 3);
    expect(actor.position.x).toBeCloseTo(10 - CONFIG.radius);
    expect(actor.moving).toBe(false);
  });

  it('slides along the map edge when moving diagonally into it', () => {
    const actor = walk(OPEN_MAP, { x: 9, z: 0 }, { x: 1, z: 1 }, 1);
    expect(actor.position.x).toBeCloseTo(10 - CONFIG.radius);
    expect(actor.position.z).toBeGreaterThan(1);
    expect(actor.moving).toBe(true);
  });

  it.each([
    { x: -1, z: 0 },
    { x: 0, z: 1 },
    { x: 0, z: -1 },
  ])('stops at every edge (%o)', (direction) => {
    const actor = walk(OPEN_MAP, { x: 0, z: 0 }, direction, 20);
    expect(isPositionFree(actor.position, CONFIG.radius, OPEN_MAP)).toBe(true);
    expect(Math.max(Math.abs(actor.position.x), Math.abs(actor.position.z))).toBeCloseTo(
      10 - CONFIG.radius,
    );
  });
});

describe('stepMovement obstacles', () => {
  const rock: CollisionMap = {
    ...OPEN_MAP,
    obstacles: [{ x: 3, z: 0, radius: 0.5 }],
  };

  it('stops in front of an obstacle hit head-on', () => {
    const actor = walk(rock, { x: 0, z: 0 }, { x: 1, z: 0 }, 3);
    expect(actor.position.x).toBeCloseTo(3 - 0.5 - CONFIG.radius, 3);
    expect(actor.moving).toBe(false);
    expect(isPositionFree(actor.position, CONFIG.radius, rock)).toBe(true);
  });

  it('slides around an obstacle hit off-centre', () => {
    const actor = walk(rock, { x: 0, z: 0.2 }, { x: 1, z: 0 }, 4);
    expect(actor.position.x).toBeGreaterThan(3.5);
    expect(isPositionFree(actor.position, CONFIG.radius, rock)).toBe(true);
  });

  it('never ends a frame inside an obstacle, even with a long frame', () => {
    let actor = createActorMovement({ x: 0, z: 0 });
    for (let i = 0; i < 20; i += 1) {
      actor = stepMovement(actor, { x: 1, z: 0.01 }, 0.1, rock, CONFIG);
      expect(isPositionFree(actor.position, CONFIG.radius, rock)).toBe(true);
    }
  });

  it('cannot squeeze through a gap narrower than the actor', () => {
    const wall: CollisionMap = {
      ...OPEN_MAP,
      obstacles: [
        { x: 3, z: -0.75, radius: 0.5 },
        { x: 3, z: 0.75, radius: 0.5 },
      ],
    };
    const actor = walk(wall, { x: 0, z: 0 }, { x: 1, z: 0 }, 4);
    expect(actor.position.x).toBeLessThan(3);
    expect(isPositionFree(actor.position, CONFIG.radius, wall)).toBe(true);
  });

  it('passes through a gap wider than the actor', () => {
    const gate: CollisionMap = {
      ...OPEN_MAP,
      obstacles: [
        { x: 3, z: -1.2, radius: 0.5 },
        { x: 3, z: 1.2, radius: 0.5 },
      ],
    };
    const actor = walk(gate, { x: 0, z: 0 }, { x: 1, z: 0 }, 3);
    expect(actor.position.x).toBeGreaterThan(5);
  });
});

describe('facingFromDirection', () => {
  it('uses 0 for +Z and PI/2 for +X', () => {
    expect(facingFromDirection({ x: 0, z: 1 })).toBe(0);
    expect(facingFromDirection({ x: 1, z: 0 })).toBeCloseTo(Math.PI / 2);
  });
});

describe('nearestFreePosition', () => {
  const house: CollisionMap = {
    bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10 },
    obstacles: [{ kind: 'box', x: 0, z: 0, halfX: 3, halfZ: 2, rotation: 0 }],
  };

  it('keeps a free position', () => {
    expect(nearestFreePosition({ x: 5, z: 5 }, 0.3, house)).toEqual({ x: 5, z: 5 });
  });

  it('moves an actor out of a building through the nearest side', () => {
    const p = nearestFreePosition({ x: 0.5, z: 1.5 }, 0.3, house);
    expect(isPositionFree(p, 0.3, house)).toBe(true);
    expect(p.z).toBeGreaterThan(2);
    expect(Math.hypot(p.x - 0.5, p.z - 1.5)).toBeLessThan(1);
  });

  it('brings a position from outside the bounds back in', () => {
    expect(nearestFreePosition({ x: 50, z: 0 }, 0.3, house)).toEqual({ x: 9.7, z: 0 });
  });
});
