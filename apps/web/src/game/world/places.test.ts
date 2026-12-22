import { describe, expect, it } from 'vitest';
import {
  PLAYER_MOVEMENT,
  createActorMovement,
  distanceToObstacle,
  findNearestInteractable,
  isPositionFree,
  stepMovement,
  type Vec2,
} from '@tiny-realms/engine';
import { distance } from '../../scene/forest/geometry';
import { PATH_HALF_WIDTH } from '../../scene/forest/layout';
import { PLAYER_SPAWN } from '../forestMap';
import { VILLAGERS, WORLD_INTERACTABLES, getInteractable, type VillagerId } from '../interactables';
import { SQUARE, VILLAGE_BUILDINGS, villageGroundDistance } from './birchford';
import { bridgePlacements } from './bridge';
import { REEDS, SHORE_ROCKS } from './mirrorLake';
import { PATHS, worldPathDistance } from './paths';
import { doorsOf, placementObstacles, toMap, toModelAxes } from './placeModels';
import { PLACE_PLACEMENTS, builtDistance, isPlaceNear, wallDistance } from './places';
import { getRegion } from './regions';
import { BRIDGE, LAKE, PIER, waterDistance } from './water';
import { WORLD_COLLISION_MAP, WORLD_VEGETATION } from './worldMap';

const { radius } = PLAYER_MOVEMENT;
const DT = 1 / 60;

/** Sprints along the points; returns where the hero ends up. */
function walk(points: readonly Vec2[], from: Vec2 = points[0] ?? PLAYER_SPAWN): Vec2 {
  let hero = createActorMovement(from);
  for (const target of points) {
    for (let t = 0; t < 20 && distance(hero.position, target) > 0.15; t += DT) {
      const direction = { x: target.x - hero.position.x, z: target.z - hero.position.z };
      hero = stepMovement(hero, direction, DT, WORLD_COLLISION_MAP, PLAYER_MOVEMENT, true);
    }
  }
  return hero.position;
}

const nearest = (p: Vec2) => findNearestInteractable(p, WORLD_INTERACTABLES)?.id;

/** The way from the camp, then on from the end of the path. */
const TO_VILLAGE = [{ x: 5, z: 1.6 }, ...PATHS.camp_birchford];
const TO_LAKE = [{ x: 5, z: 1.6 }, ...PATHS.camp_mirror_lake];

describe('models on the map', () => {
  it('turns points like Three.js, and back', () => {
    const placement = { model: 'inn', x: 10, z: 20, rotation: Math.PI / 2 } as const;
    // A quarter turn takes the model's front (+Z) to +X.
    const front = toMap(placement, { x: 0, z: 1 });
    expect(front.x).toBeCloseTo(11);
    expect(front.z).toBeCloseTo(20);
    const back = toModelAxes(placement, { x: front.x - 10, z: front.z - 20 });
    expect(back.x).toBeCloseTo(0);
    expect(back.z).toBeCloseTo(1);
  });

  it('do not stand in each other, on a path or in the water', () => {
    for (const a of PLACE_PLACEMENTS) {
      const others = placementObstacles(PLACE_PLACEMENTS.filter((b) => b !== a));
      for (const o of others) {
        expect(distanceToObstacle(o, a.x, a.z), `${a.model} ${a.x}, ${a.z}`).toBeGreaterThan(0.2);
      }
      expect(waterDistance(a)).toBeGreaterThan(0.3);
    }
    for (const point of Object.values(PATHS).flat()) {
      for (const o of placementObstacles(PLACE_PLACEMENTS)) {
        expect(
          distanceToObstacle(o, point.x, point.z),
          `${JSON.stringify(point)} ${JSON.stringify(o)}`,
        ).toBeGreaterThan(PATH_HALF_WIDTH);
      }
    }
  });
});

describe('walking from the camp', () => {
  it('has 5 to 7 buildings, each with a door the hero can stand at', () => {
    const doors = doorsOf(PLACE_PLACEMENTS);
    expect(VILLAGE_BUILDINGS.length).toBeGreaterThanOrEqual(5);
    expect(VILLAGE_BUILDINGS.length).toBeLessThanOrEqual(7);
    expect(doors).toHaveLength(VILLAGE_BUILDINGS.length);
    for (const { model, position } of doors) {
      expect(isPositionFree(position, radius, WORLD_COLLISION_MAP), model).toBe(true);
    }
  });

  it('ends on the square of Birchford', () => {
    expect(distance(walk(TO_VILLAGE, PLAYER_SPAWN), SQUARE.center)).toBeLessThan(0.3);
  });

  it.each<[VillagerId, readonly Vec2[]]>([
    ['elder', []],
    ['innkeeper', []],
    ['blacksmith', [{ x: 29.6, z: 31.5 }]],
  ])(
    'continues to the %s',
    (id, via) => {
      const hero = walk([...TO_VILLAGE, ...via, getInteractable(id).position], PLAYER_SPAWN);
      expect(nearest(hero)).toBe(id);
    },
    20_000,
  );

  it('continues along the shore and the pier to the fisherman', () => {
    const onPier = [
      { x: PIER.x, z: PIER.shoreZ + 0.4 },
      { x: PIER.x, z: PIER.endZ + 1.6 },
    ];
    const hero = walk([...TO_LAKE, ...onPier, getInteractable('fisherman').position], PLAYER_SPAWN);
    expect(nearest(hero)).toBe('fisherman');
    expect(waterDistance(hero)).toBeLessThan(-2);
  });

  it('goes from the village to the lake', () => {
    const end = PATHS.birchford_mirror_lake.at(-1) ?? PLAYER_SPAWN;
    expect(distance(walk(PATHS.birchford_mirror_lake), end)).toBeLessThan(0.3);
  });
});

describe('the pier', () => {
  it('does not let the hero off into the lake', () => {
    const start = { x: PIER.x - 0.3, z: PIER.endZ + 2 };
    for (let i = 0; i < 32; i += 1) {
      const angle = (i / 32) * Math.PI * 2;
      const target = { x: start.x + Math.cos(angle) * 30, z: start.z + Math.sin(angle) * 30 };
      let hero = createActorMovement(start);
      for (let t = 0; t < 4; t += DT) {
        const direction = { x: target.x - hero.position.x, z: target.z - hero.position.z };
        hero = stepMovement(hero, direction, DT, WORLD_COLLISION_MAP, PLAYER_MOVEMENT, true);
        const { x, z } = hero.position;
        if (waterDistance({ x, z }) < -0.1) {
          expect(Math.abs(x - PIER.x)).toBeLessThanOrEqual(PIER.halfWidth - radius + 0.01);
          expect(z).toBeGreaterThan(PIER.endZ);
        }
      }
    }
  });
});

describe('the bridge', () => {
  const across = (p: Vec2) =>
    (p.x - BRIDGE.center.x) * BRIDGE.across.x + (p.z - BRIDGE.center.z) * BRIDGE.across.z;

  it('misses its middle section while it is broken', () => {
    const open = bridgePlacements('open');
    const broken = bridgePlacements('broken');
    expect(open).toHaveLength(3);
    expect(open.filter((a) => !broken.some((b) => b.x === a.x && b.z === a.z))).toEqual([open[1]]);
    // The two that are left stand on opposite banks.
    expect(broken.map((p) => Math.sign(across(p)))).toEqual([-1, 1]);
  });
});

describe('the surroundings', () => {
  it('keeps vegetation away from buildings, doors and villagers', () => {
    const { pines, broadleaf, birches, maples, grass, bushes } = WORLD_VEGETATION;
    for (const tree of [...pines, ...broadleaf, ...birches, ...maples]) {
      expect(builtDistance(tree)).toBeGreaterThan(0.9);
      expect(wallDistance(tree)).toBeGreaterThan(1.8);
    }
    for (const plant of [...grass, ...bushes]) expect(builtDistance(plant)).toBeGreaterThan(0);
    for (const { position } of VILLAGERS) expect(builtDistance(position)).toBeLessThan(0);
    expect(builtDistance({ x: 0, z: 0 })).toBe(Infinity);
    expect(villageGroundDistance(SQUARE.center)).toBeLessThan(0);
  });

  it('puts the rocks on the shore and the reeds in the shallows', () => {
    for (const rock of SHORE_ROCKS) {
      expect(waterDistance(rock)).toBeGreaterThan(0.5);
      expect(waterDistance(rock)).toBeLessThan(2);
      expect(worldPathDistance(rock)).toBeGreaterThan(PATH_HALF_WIDTH + 0.5);
    }
    expect(REEDS.length).toBeGreaterThan(60);
    for (const reed of REEDS) {
      expect(waterDistance(reed)).toBeLessThan(0);
      expect(Math.abs(reed.x - PIER.x)).toBeGreaterThan(PIER.halfWidth + 0.5);
      expect(distance(reed, LAKE.center)).toBeGreaterThan(LAKE.radius - 1.2);
    }
  });
});

describe('isPlaceNear', () => {
  it('needs no place at the start, and each one well before it comes into view', () => {
    for (const id of ['birchford', 'mirror_lake'] as const) {
      expect(isPlaceNear(id, PLAYER_SPAWN)).toBe(false);
      const { center, radius: size } = getRegion(id);
      expect(isPlaceNear(id, { x: center.x - size - 20, z: center.z })).toBe(true);
    }
    expect(isPlaceNear('bridge', BRIDGE.center)).toBe(true);
    expect(isPlaceNear('bridge', getRegion('birchford').center)).toBe(false);
  });
});
