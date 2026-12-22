import { describe, expect, it } from 'vitest';
import {
  MINE_FREE,
  MIRA_FREE,
  PLAYER_MOVEMENT,
  createActorMovement,
  interactableObstacles,
  isPositionFree,
  stepMovement,
  type CollisionMap,
  type Vec2,
} from '@tiny-realms/engine';
import { FOREST_LAYOUT, PLAYER_SPAWN, VARIANT_COUNTS } from '../forestMap';
import { createForestObstacles } from '../../scene/forest/colliders';
import { PROP_PLACEMENTS, propObstacles } from '../../scene/forest/props';
import { WORLD_INTERACTABLES } from '../interactables';
import { distance } from '../../scene/forest/geometry';
import {
  PATH_HALF_WIDTH,
  PLAYABLE_HALF_SIZE,
  clearingDistance,
  forestShade,
} from '../../scene/forest/layout';
import { areaAt, worldShade } from './look';
import { PATHS, newPathDistance, worldPathDistance, type PathId } from './paths';
import { REGIONS, WORLD_BOUNDS, WORLD_HALF_SIZE, getRegion } from './regions';
import { wallDistance } from './places';
import { BACKDROP_HALF_SIZE, generateWorldVegetation } from './vegetation';
import { BRIDGE, LAKE, RIVER_HALF_WIDTH, isOnPier, waterDistance } from './water';
import {
  WORLD_COLLISION_MAP,
  WORLD_VEGETATION,
  activeInteractables,
  createWorldCollisionMap,
  fightCollisionMap,
  heroPositionFrom,
} from './worldMap';
import { GUARD_SPOT, ISLAND_LANDING, ISLAND_NECK, MIRA_SPOT } from './gloomfen';
import { withFlags } from '../../test/quests';

const { radius } = PLAYER_MOVEMENT;
/** With the bridge mended and nobody in the way to Mira's island or in the mine. */
const freed = withFlags(MIRA_FREE, MINE_FREE);
const OPEN_MAP = createWorldCollisionMap('open', activeInteractables(freed));

const IN_THE_MINE = ['silent_mine', 'mine_shaft'];

const STEP = 0.25;
const SIZE = (WORLD_HALF_SIZE * 2) / STEP + 1;
const toCell = (value: number) => Math.round((value + WORLD_HALF_SIZE) / STEP);

/** Every place the hero can reach from the spawn point, on a fine grid. */
function floodFill(map: CollisionMap): (p: Vec2, within?: number) => boolean {
  const reached = new Uint8Array(SIZE * SIZE);
  const queue: number[] = [toCell(PLAYER_SPAWN.z) * SIZE + toCell(PLAYER_SPAWN.x)];
  reached[queue[0] ?? 0] = 1;
  for (let cell = queue.pop(); cell !== undefined; cell = queue.pop()) {
    const column = cell % SIZE;
    const row = (cell - column) / SIZE;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const c = column + dx;
      const r = row + dz;
      if (c < 0 || r < 0 || c >= SIZE || r >= SIZE || reached[r * SIZE + c]) continue;
      const p = { x: c * STEP - WORLD_HALF_SIZE, z: r * STEP - WORLD_HALF_SIZE };
      if (!isPositionFree(p, radius, map)) continue;
      reached[r * SIZE + c] = 1;
      queue.push(r * SIZE + c);
    }
  }
  return (p, within = 0.5) => {
    const cells = Math.ceil(within / STEP);
    for (let r = toCell(p.z) - cells; r <= toCell(p.z) + cells; r += 1) {
      for (let c = toCell(p.x) - cells; c <= toCell(p.x) + cells; c += 1) {
        if (reached[r * SIZE + c]) return true;
      }
    }
    return false;
  };
}

/** Sprints from point to point; stops early when the hero gets stuck. */
function sprintAlong(points: readonly Vec2[], map: CollisionMap): Vec2 {
  let hero = createActorMovement(points[0] ?? PLAYER_SPAWN);
  for (const target of points.slice(1)) {
    for (let t = 0; t < 10 && distance(hero.position, target) > 0.2; t += 1 / 60) {
      const direction = { x: target.x - hero.position.x, z: target.z - hero.position.z };
      hero = stepMovement(hero, direction, 1 / 60, map, PLAYER_MOVEMENT, true);
    }
  }
  return hero.position;
}

describe('reaching the regions from the camp', () => {
  const closed = floodFill(WORLD_COLLISION_MAP);
  const open = floodFill(OPEN_MAP);
  const shore = { x: LAKE.center.x, z: LAKE.center.z + LAKE.radius + 1 };

  it('reaches Birchford, Gloomfen and the shore of Mirror Lake', () => {
    expect(closed(getRegion('birchford').center)).toBe(true);
    expect(closed(getRegion('gloomfen').center)).toBe(true);
    expect(closed(shore)).toBe(true);
  });

  it('reaches everything there is to talk to, to look at and to take, without the bridge', () => {
    for (const { id, position, interactionRange } of WORLD_INTERACTABLES) {
      // Mira has to be freed first, and the mine is beyond the river.
      const later = id === 'mira_trapped' || IN_THE_MINE.includes(id);
      expect(closed(position, interactionRange - 0.4), id).toBe(!later);
    }
  });

  it('reaches the cyclops, and the shaft behind it, over the open bridge', () => {
    const reached = floodFill(createWorldCollisionMap('open'));
    for (const { id, position, interactionRange } of WORLD_INTERACTABLES) {
      if (IN_THE_MINE.includes(id)) {
        expect(reached(position, interactionRange - 0.4), id).toBe(true);
      }
    }
  });

  it("gets to Mira's island only once the mushrooms are gone", () => {
    expect(closed(ISLAND_LANDING)).toBe(false);
    expect(closed(ISLAND_NECK)).toBe(true);
    expect(open(ISLAND_LANDING)).toBe(true);
    expect(open(MIRA_SPOT, 1.35)).toBe(true);
  });

  it('does not reach Greyridge while the bridge is broken', () => {
    const { center, radius: size } = getRegion('greyridge');
    expect(closed(center, size)).toBe(false);
    // Nor anything else beyond the river, such as the far shore of the lake.
    expect(closed({ x: 0, z: -40 }, 8)).toBe(false);
    expect(closed({ x: 24, z: -44 }, 5)).toBe(false);
  });

  it('reaches Greyridge when the bridge is open', () => {
    expect(open(getRegion('greyridge').center)).toBe(true);
    expect(open(shore)).toBe(true);
  });

  it('never reaches the water except on the pier, whatever the bridge', () => {
    for (let i = 0; i < 64; i += 1) {
      const angle = (i / 64) * Math.PI * 2;
      const inLake = {
        x: LAKE.center.x + Math.cos(angle) * (LAKE.radius - 1),
        z: LAKE.center.z + Math.sin(angle) * (LAKE.radius - 1),
      };
      if (isOnPier(inLake)) continue;
      expect(open(inLake, 0), JSON.stringify(inLake)).toBe(false);
    }
  });
});

describe('a save from before the world grew', () => {
  it('leaves the hero standing on free ground', () => {
    const edge = PLAYABLE_HALF_SIZE;
    const bounds = { minX: -edge, maxX: edge, minZ: -edge, maxZ: edge };
    const oldMap: CollisionMap = {
      bounds,
      obstacles: [
        ...createForestObstacles(FOREST_LAYOUT, bounds),
        ...propObstacles(PROP_PLACEMENTS),
        ...interactableObstacles(WORLD_INTERACTABLES),
      ],
    };
    let free = 0;
    for (let x = -edge; x <= edge; x += 0.1) {
      for (let z = -edge; z <= edge; z += 0.1) {
        if (!isPositionFree({ x, z }, radius, oldMap)) continue;
        free += 1;
        if (!isPositionFree({ x, z }, radius, WORLD_COLLISION_MAP)) expect.fail(`${x}, ${z}`);
      }
    }
    expect(free).toBeGreaterThan(10000);
  });
});

describe('a save with the hero on the island', () => {
  it('puts the hero in front of the mushrooms, not behind them', () => {
    const start = withFlags();
    const at = heroPositionFrom(ISLAND_LANDING, start, 'broken');
    expect(distance(at, ISLAND_NECK)).toBeLessThan(0.3);
    expect(isPositionFree(at, radius, WORLD_COLLISION_MAP)).toBe(true);
    expect(heroPositionFrom(ISLAND_NECK, start, 'broken')).toEqual(ISLAND_NECK);
    expect(heroPositionFrom(ISLAND_LANDING, freed, 'broken')).toEqual(ISLAND_LANDING);
  });
});

describe('paths', () => {
  it.each(Object.keys(PATHS) as PathId[])('%s can be sprinted from end to end', (id) => {
    const path = PATHS[id];
    const end = path[path.length - 1] ?? PLAYER_SPAWN;
    expect(distance(sprintAlong(path, OPEN_MAP), end)).toBeLessThan(0.3);
  });

  it('the river stops the hero on the way to the mine', () => {
    const path = PATHS.camp_mine;
    const pastBridge = path.findIndex((p) => waterDistance(p) < 0);
    const hero = sprintAlong(path.slice(0, pastBridge + 1), WORLD_COLLISION_MAP);
    expect(distance(hero, BRIDGE.center)).toBeLessThan(RIVER_HALF_WIDTH + 1.5);
    const side =
      (hero.x - BRIDGE.center.x) * BRIDGE.across.x + (hero.z - BRIDGE.center.z) * BRIDGE.across.z;
    expect(side).toBeLessThan(-RIVER_HALF_WIDTH);
  });

  it('stay dry except at the bridge', () => {
    for (const point of Object.values(PATHS).flat()) {
      if (distance(point, BRIDGE.center) < 4) continue;
      expect(waterDistance(point), JSON.stringify(point)).toBeGreaterThan(0.5);
    }
  });
});

describe('water', () => {
  it('blocks exactly where it is drawn', () => {
    let wet = 0;
    for (let x = -53; x <= 53; x += 0.5) {
      for (let z = -53; z <= 20; z += 0.5) {
        const depth = waterDistance({ x, z });
        // The blocks at the bridge are a touch larger than the curved river.
        if (Math.abs(depth) < 0.35 || isOnPier({ x, z })) continue;
        if (depth < 0) {
          wet += 1;
          expect(isPositionFree({ x, z }, 0.01, WORLD_COLLISION_MAP), `${x}, ${z}`).toBe(false);
        }
      }
    }
    expect(wet).toBeGreaterThan(1500);
  });
});

describe('world vegetation', () => {
  const { pines, broadleaf, deadTrees, birches, maples, rocks, bushes, grass } = WORLD_VEGETATION;
  const trees = [...pines, ...broadleaf, ...deadTrees, ...birches, ...maples];

  it('is deterministic', () => {
    expect(generateWorldVegetation(FOREST_LAYOUT, VARIANT_COUNTS)).toEqual(WORLD_VEGETATION);
  });

  it('keeps paths and water clear', () => {
    for (const tree of trees) {
      expect(worldPathDistance(tree)).toBeGreaterThanOrEqual(PATH_HALF_WIDTH + 1);
      expect(waterDistance(tree)).toBeGreaterThan(1);
    }
    for (const item of [...rocks, ...bushes]) {
      expect(worldPathDistance(item)).toBeGreaterThan(PATH_HALF_WIDTH);
      expect(waterDistance(item)).toBeGreaterThan(0.5);
    }
    for (const blade of grass) expect(waterDistance(blade)).toBeGreaterThan(0);
  });

  it('leaves open ground in the middle of the regions', () => {
    // In the middle of Greyridge is the mine (greyridge.test.ts).
    for (const id of ['birchford', 'gloomfen'] as const) {
      const { center } = getRegion(id);
      for (const item of [...trees, ...rocks]) {
        expect(distance(item, center)).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('gives each region its own trees', () => {
    const share = (id: (typeof REGIONS)[number]['id'], kind: readonly Vec2[]) => {
      const { center, radius: size } = getRegion(id);
      const inside = (tree: Vec2) => distance(tree, center) < size - 1;
      return kind.filter(inside).length / trees.filter(inside).length;
    };
    expect(share('birchford', birches)).toBeGreaterThan(0.65);
    expect(share('mirror_lake', maples)).toBeGreaterThan(0.6);
    expect(share('gloomfen', deadTrees)).toBeGreaterThan(0.8);
    expect(share('forgotten_forest', pines)).toBeGreaterThan(0.75);
  });

  it('keeps the old forest except where the new paths run and the stable stands', () => {
    for (const kind of ['pines', 'broadleaf', 'deadTrees', 'rocks', 'bushes'] as const) {
      const now = new Set(WORLD_VEGETATION[kind]);
      const removed = FOREST_LAYOUT[kind].filter((p) => !now.has(p));
      // The stable of Birchford reaches into the far corner of the old trees.
      for (const p of removed) {
        if (wallDistance(p) > 2) expect(newPathDistance(p)).toBeLessThan(PATH_HALF_WIDTH + 1.2);
      }
    }
    const allNow = new Set(trees);
    const treesBefore = [...FOREST_LAYOUT.pines, ...FOREST_LAYOUT.broadleaf];
    const kept = treesBefore.filter((p) => allNow.has(p)).length;
    expect(kept / treesBefore.length).toBeGreaterThan(0.8);
  });

  it('adds no trees or rocks to the old map', () => {
    const before = new Set([...FOREST_LAYOUT.pines, ...FOREST_LAYOUT.broadleaf]);
    for (const p of [...FOREST_LAYOUT.deadTrees, ...FOREST_LAYOUT.rocks]) before.add(p);
    for (const p of [...trees, ...rocks]) {
      if (Math.max(Math.abs(p.x), Math.abs(p.z)) < PLAYABLE_HALF_SIZE) {
        expect(before.has(p)).toBe(true);
      }
    }
  });

  it('reaches past the edge of the world on every side', () => {
    for (const axis of ['x', 'z'] as const) {
      const values = trees.map((tree) => tree[axis]);
      expect(Math.min(...values)).toBeLessThan(-BACKDROP_HALF_SIZE + 2);
      expect(Math.max(...values)).toBeGreaterThan(BACKDROP_HALF_SIZE - 2);
    }
  });
});

describe('the look of the world', () => {
  it('has every region inside the bounds and at its own centre', () => {
    for (const { id, center } of REGIONS) {
      expect(areaAt(center, 0.99)).toBe(id);
      expect(Math.max(Math.abs(center.x), Math.abs(center.z))).toBeLessThan(WORLD_BOUNDS.maxX);
    }
    expect(areaAt({ x: 0, z: 40 }, 0)).toBe('wilds');
  });

  it('keeps the old shading of the forest', () => {
    for (let x = -10; x <= 10; x += 2) {
      for (let z = -10; z <= 10; z += 2) expect(worldShade({ x, z })).toBe(forestShade({ x, z }));
    }
    expect(clearingDistance(PLAYER_SPAWN)).toBeLessThan(0);
  });
});

describe('fightCollisionMap', () => {
  it('leaves out the enemies of its own encounter, whatever fight came before', () => {
    const start = withFlags();
    const crabs = fightCollisionMap(start, 'broken', 'pier_crabs');
    const mushrooms = fightCollisionMap(start, 'broken', 'island_mushrooms');
    expect(isPositionFree(GUARD_SPOT, radius, crabs)).toBe(false);
    expect(isPositionFree(GUARD_SPOT, radius, mushrooms)).toBe(true);
    // Made once, not in every frame.
    expect(fightCollisionMap(start, 'broken', 'island_mushrooms')).toBe(mushrooms);
  });
});
