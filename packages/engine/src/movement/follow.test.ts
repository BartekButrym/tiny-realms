import { describe, expect, it } from 'vitest';
import { PLAYER_MOVEMENT } from './config';
import {
  FOLLOW,
  createFollower,
  extendTrail,
  placeFollower,
  stepFollower,
  stepLeaving,
  type Follower,
} from './follow';
import { createCollisionMap } from './grid';
import { createActorMovement, isPositionFree, stepMovement } from './movement';
import type { ActorMovement, CollisionMap, Obstacle, Vec2 } from './types';

const FRAME = 1 / 60;
const { radius } = PLAYER_MOVEMENT;
const mapWith = (...obstacles: Obstacle[]): CollisionMap =>
  createCollisionMap({ minX: -40, maxX: 40, minZ: -40, maxZ: 40 }, obstacles);
const OPEN = mapWith();
const apart = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const EAST: Vec2 = { x: 1, z: 0 };
const WEST: Vec2 = { x: -1, z: 0 };
const SOUTH: Vec2 = { x: 0, z: 1 };
const STILL: Vec2 = { x: 0, z: 0 };

type Pair = { hero: ActorMovement; mira: Follower };

/** Both of them walk for a while; `check` sees every frame. */
function walk(
  pair: Pair,
  direction: Vec2,
  seconds: number,
  map: CollisionMap,
  { sprint = false, check = (_: Pair) => {} } = {},
): Pair {
  let { hero, mira } = pair;
  for (let i = 0; i < Math.round(seconds / FRAME); i += 1) {
    hero = stepMovement(hero, direction, FRAME, map, PLAYER_MOVEMENT, sprint);
    mira = stepFollower(mira, hero, FRAME, map, PLAYER_MOVEMENT);
    check({ hero, mira });
  }
  return { hero, mira };
}

const pairAt = (hero: Vec2, mira: Vec2): Pair => ({
  hero: createActorMovement(hero),
  mira: createFollower(createActorMovement(mira)),
});

describe('extendTrail', () => {
  it('remembers a point only after a step of some length', () => {
    const start = [{ x: 0, z: 0 }];
    expect(extendTrail(start, { x: 0.1, z: 0 })).toBe(start);
    expect(extendTrail(start, { x: 0.3, z: 0 })).toEqual([
      { x: 0, z: 0 },
      { x: 0.3, z: 0 },
    ]);
  });

  it('forgets a detour once the hero is back where it began', () => {
    const out = [0, 0.3, 0.6, 0.9, 1.2].map((x) => ({ x, z: 0 }));
    const back = [0.9, 0.6, 0.3].reduce(
      (trail, x) => extendTrail(trail, { x, z: 0 }),
      out as readonly Vec2[],
    );
    expect(back.length).toBeLessThanOrEqual(3);
    expect(back[0]).toEqual({ x: 0, z: 0 });
  });
});

describe('stepFollower', () => {
  it('stands still while the hero is close', () => {
    const { mira } = walk(pairAt({ x: 1, z: 0 }, { x: 0, z: 0 }), STILL, 1, OPEN);
    expect(mira.actor.position).toEqual({ x: 0, z: 0 });
    expect(mira.actor.moving).toBe(false);
  });

  it('walks about 1.2 units behind a walking hero, without stopping and starting', () => {
    let pair = walk(pairAt({ x: 1.2, z: 0 }, { x: 0, z: 0 }), EAST, 1, OPEN);
    pair = walk(pair, EAST, 3, OPEN, {
      check: ({ hero, mira }) => {
        expect(mira.actor.moving).toBe(true);
        expect(mira.actor.sprinting).toBe(false);
        expect(apart(hero.position, mira.actor.position)).toBeGreaterThan(1.1);
        expect(apart(hero.position, mira.actor.position)).toBeLessThan(1.6);
      },
    });
    pair = walk(pair, STILL, 1, OPEN);
    expect(pair.mira.actor.moving).toBe(false);
    expect(apart(pair.hero.position, pair.mira.actor.position)).toBeCloseTo(FOLLOW.distance, 1);
  });

  it('runs to catch up, and keeps up with a sprint', () => {
    let pair = walk(pairAt({ x: 5, z: 0 }, { x: 0, z: 0 }), STILL, FRAME * 2, OPEN);
    expect(pair.mira.actor.sprinting).toBe(true);
    pair = walk(pair, EAST, 6, OPEN, { sprint: true });
    expect(pair.mira.actor.sprinting).toBe(true);
    expect(apart(pair.hero.position, pair.mira.actor.position)).toBeLessThan(3);
  });

  it('goes around an obstacle the way the hero did, never through it', () => {
    const wall: Obstacle = { kind: 'box', x: 4, z: 0, halfX: 0.2, halfZ: 3, rotation: 0 };
    const map = mapWith(wall);
    const check = ({ mira }: Pair) => {
      expect(isPositionFree(mira.actor.position, radius - 1e-6, map)).toBe(true);
      for (const point of mira.trail) expect(isPositionFree(point, radius - 1e-6, map)).toBe(true);
    };
    let pair = pairAt({ x: 3, z: 0 }, { x: 1.8, z: 0 });
    // Down along the wall, around its end and back up on the other side.
    for (const [direction, seconds] of [
      [SOUTH, 1.8],
      [EAST, 1.2],
      [{ x: 0, z: -1 }, 1.8],
    ] as const) {
      pair = walk(pair, direction, seconds, map, { check });
    }
    pair = walk(pair, STILL, 2, map, { check });
    expect(pair.hero.position.x).toBeGreaterThan(4.4);
    expect(pair.mira.actor.position.x).toBeGreaterThan(4.4);
    expect(apart(pair.hero.position, pair.mira.actor.position)).toBeLessThan(1.4);
  });

  it('does not cut through a fence to a hero who is near, but on the other side', () => {
    const map = mapWith({ kind: 'box', x: 0, z: 0, halfX: 0.05, halfZ: 5, rotation: 0 });
    const trail = [
      { x: -0.5, z: 5.6 },
      { x: 0.5, z: 5.6 },
      { x: 0.5, z: 0 },
    ];
    const pair: Pair = {
      hero: createActorMovement({ x: 0.5, z: 0 }),
      mira: { ...createFollower(createActorMovement({ x: -0.5, z: 0 })), trail },
    };
    const { mira } = walk(pair, STILL, 0.5, map);
    expect(mira.actor.position.z).toBeGreaterThan(0.5);
  });

  it('steps out of the way of a hero who walks at it, and never stops the hero', () => {
    const alone = walk(pairAt({ x: 3, z: 0 }, { x: 30, z: 30 }), WEST, 2, OPEN).hero;
    let closest = Infinity;
    const { hero } = walk(pairAt({ x: 3, z: 0 }, { x: 1, z: 0.05 }), WEST, 2, OPEN, {
      check: (pair) => {
        closest = Math.min(closest, apart(pair.hero.position, pair.mira.actor.position));
      },
    });
    expect(hero.position).toEqual(alone.position);
    expect(closest).toBeGreaterThan(0.3);
  });

  it('reappears near the hero when it is stuck', () => {
    const cage: Obstacle[] = [
      { kind: 'box', x: -1, z: 0, halfX: 0.2, halfZ: 1, rotation: 0 },
      { kind: 'box', x: 1, z: 0, halfX: 0.2, halfZ: 1, rotation: 0 },
      { kind: 'box', x: 0, z: 1, halfX: 1, halfZ: 0.2, rotation: 0 },
      { kind: 'box', x: 0, z: -1, halfX: 1, halfZ: 0.2, rotation: 0 },
    ];
    const map = mapWith(...cage);
    const pair = walk(pairAt({ x: 5, z: 0 }, { x: 0, z: 0 }), STILL, 3, map);
    expect(apart(pair.hero.position, pair.mira.actor.position)).toBeLessThan(1.5);
    expect(isPositionFree(pair.mira.actor.position, radius, map)).toBe(true);
  });

  it('reappears near a hero who is more than 12 units away', () => {
    const { hero, mira } = walk(pairAt({ x: 13, z: 0 }, { x: 0, z: 0 }), STILL, FRAME, OPEN);
    expect(apart(hero.position, mira.actor.position)).toBeLessThan(1.5);
  });

  it('is beside the hero again after the hero woke up somewhere else', () => {
    const pair = walk(pairAt({ x: 1.2, z: 0 }, { x: 0, z: 0 }), EAST, 1, OPEN);
    const elsewhere = { hero: createActorMovement({ x: 8, z: 3 }), mira: pair.mira };
    const { hero, mira } = walk(elsewhere, STILL, FRAME, OPEN);
    expect(apart(hero.position, mira.actor.position)).toBeLessThan(1.5);
  });
});

describe('placeFollower', () => {
  it('puts it behind the hero', () => {
    const hero = createActorMovement({ x: 2, z: 2 }, 0);
    const { actor } = placeFollower(hero, OPEN, radius);
    expect(actor.position.x).toBeCloseTo(2);
    expect(actor.position.z).toBeCloseTo(2 - FOLLOW.distance);
  });

  it('never puts it on the other side of a wall or into one', () => {
    const map = mapWith({ kind: 'box', x: 0, z: 1, halfX: 10, halfZ: 0.1, rotation: 0 });
    const { actor } = placeFollower(createActorMovement({ x: 0, z: 1.6 }, 0), map, radius);
    expect(actor.position.z).toBeGreaterThan(1.3);
    expect(isPositionFree(actor.position, radius, map)).toBe(true);
  });

  it('shares the spot of a hero who has no room around', () => {
    const map = mapWith(
      { kind: 'box', x: 0, z: 0.45, halfX: 5, halfZ: 0.1, rotation: 0 },
      { kind: 'box', x: 0, z: -0.45, halfX: 5, halfZ: 0.1, rotation: 0 },
      { x: 0.7, z: 0, radius: 0.35 },
      { x: -0.7, z: 0, radius: 0.35 },
    );
    const hero = createActorMovement({ x: 0, z: 0 });
    expect(placeFollower(hero, map, radius).actor.position).toEqual(hero.position);
  });
});

describe('stepLeaving', () => {
  /** Lets it go until it is out of sight, and returns where it went. */
  function leave({ hero, mira }: Pair, map: CollisionMap, seconds = 30): Vec2[] {
    const way: Vec2[] = [];
    let follower: Follower | null = mira;
    for (let i = 0; i < seconds / FRAME && follower; i += 1) {
      way.push(follower.actor.position);
      follower = stepLeaving(follower, hero, FRAME, map, PLAYER_MOVEMENT);
    }
    expect(follower).toBeNull();
    return way;
  }
  const furthest = (hero: Vec2, way: readonly Vec2[]) =>
    Math.max(...way.map((p) => apart(p, hero)));

  it('goes back the way it came, out of sight, and through nothing', () => {
    // Around the end of a wall: straight back would lead into it.
    const map = mapWith({ kind: 'box', x: 0, z: 0, halfX: 0.3, halfZ: 6, rotation: 0 });
    let pair = pairAt({ x: -8, z: 0 }, { x: -9.2, z: 0 });
    pair = walk(pair, { x: 0, z: 1 }, 3, map);
    while (pair.hero.position.z < 7) pair = walk(pair, SOUTH, FRAME, map);
    while (pair.hero.position.x < 8) pair = walk(pair, EAST, FRAME, map);
    while (pair.hero.position.z > 0) pair = walk(pair, { x: 0, z: -1 }, FRAME, map);
    const way = leave(pair, map);
    for (const p of way) expect(isPositionFree(p, radius - 1e-6, map)).toBe(true);
    expect(way.some((p) => p.z > 6)).toBe(true);
    expect(furthest(pair.hero.position, way)).toBeGreaterThan(FOLLOW.leaveDistance - 1);
  });

  it('walks away from the hero when it has not come far yet', () => {
    const pair = pairAt({ x: 0, z: 0 }, { x: -1.2, z: 0 });
    const way = leave(pair, OPEN);
    expect(way.at(-1)?.x).toBeLessThan(-(FOLLOW.leaveDistance - 1));
  });

  it('is gone at last even when there is no way out', () => {
    const walls = [
      { x: 0, z: 2.5, halfX: 3, halfZ: 0.3 },
      { x: 0, z: -2.5, halfX: 3, halfZ: 0.3 },
      { x: 2.5, z: 0, halfX: 0.3, halfZ: 3 },
      { x: -2.5, z: 0, halfX: 0.3, halfZ: 3 },
    ].map((box) => ({ kind: 'box' as const, rotation: 0, ...box }));
    leave(pairAt({ x: 0, z: 0 }, { x: -1.2, z: 0 }), mapWith(...walls), 20);
  });
});
