import { describe, expect, it } from 'vitest';
import {
  MIRA_FREE,
  PLAYER_MOVEMENT,
  createActorMovement,
  isPositionFree,
  stepMovement,
  type Vec2,
} from '@tiny-realms/engine';
import { distance } from '../../scene/forest/geometry';
import { PLAYER_SPAWN } from '../forestMap';
import {
  FEN_POOLS,
  FEN_REEDS,
  GRAVES,
  GRAVEYARD,
  ISLAND,
  ISLAND_LANDING,
  MIRA_SPOT,
  poolDistance,
} from './gloomfen';
import { PATHS, worldPathDistance } from './paths';
import { getRegion } from './regions';
import { waterDistance } from './water';
import {
  WORLD_COLLISION_MAP,
  WORLD_VEGETATION,
  activeInteractables,
  createWorldCollisionMap,
} from './worldMap';
import { withFlags } from '../../test/quests';

const { radius } = PLAYER_MOVEMENT;
const DT = 1 / 60;
/** Without the mushrooms on the neck of the island. */
const FREED_MAP = createWorldCollisionMap('broken', activeInteractables(withFlags(MIRA_FREE)));

function walk(points: readonly Vec2[], from: Vec2): Vec2 {
  let hero = createActorMovement(from);
  for (const target of points) {
    for (let t = 0; t < 20 && distance(hero.position, target) > 0.15; t += DT) {
      const direction = { x: target.x - hero.position.x, z: target.z - hero.position.z };
      hero = stepMovement(hero, direction, DT, FREED_MAP, PLAYER_MOVEMENT, true);
    }
  }
  return hero.position;
}

const TO_FEN = [{ x: 0.8, z: 6 }, ...PATHS.camp_gloomfen];

describe('walking from the camp through the fen', () => {
  it('leads to the graveyard', () => {
    const hero = walk([...TO_FEN, ...PATHS.gloomfen_graveyard], PLAYER_SPAWN);
    expect(distance(hero, GRAVEYARD.center)).toBeLessThan(GRAVEYARD.radius / 2);
  });

  it('leads to the fallen trunk, close enough to talk to Mira', () => {
    const hero = walk([...TO_FEN, ...PATHS.gloomfen_island], PLAYER_SPAWN);
    expect(distance(hero, ISLAND_LANDING)).toBeLessThan(0.3);
    // The other people of the world can be talked to from 1.6 units away.
    const pushed = walk([MIRA_SPOT], hero);
    expect(distance(pushed, MIRA_SPOT)).toBeLessThan(1.6);
  });
});

describe("Mira's island", () => {
  it('has room for Mira, whom the trunk and the water keep apart from the hero', () => {
    expect(isPositionFree(MIRA_SPOT, radius, FREED_MAP)).toBe(true);
    // Every way round the trunk, in small steps, starting in front of it.
    const step = 0.1;
    const seen = new Set<string>();
    const queue: Vec2[] = [ISLAND_LANDING];
    for (let p = queue.pop(); p; p = queue.pop()) {
      const key = `${p.x.toFixed(1)},${p.z.toFixed(1)}`;
      if (seen.has(key) || distance(p, ISLAND.center) > 6) continue;
      if (!isPositionFree(p, radius, FREED_MAP)) continue;
      seen.add(key);
      expect(distance(p, MIRA_SPOT)).toBeGreaterThan(0.5);
      queue.push({ x: p.x + step, z: p.z }, { x: p.x - step, z: p.z });
      queue.push({ x: p.x, z: p.z + step }, { x: p.x, z: p.z - step });
    }
    expect(seen.size).toBeGreaterThan(100);
  });
});

describe('the pools', () => {
  it('block exactly where they are drawn', () => {
    let wet = 0;
    for (let x = -50; x <= -14; x += 0.4) {
      for (let z = 12; z <= 48; z += 0.4) {
        if (poolDistance({ x, z }) > -0.02) continue;
        wet += 1;
        expect(isPositionFree({ x, z }, 0.01, WORLD_COLLISION_MAP), `${x}, ${z}`).toBe(false);
      }
    }
    expect(wet).toBeGreaterThan(400);
  });

  it('leave the paths dry and lie near them', () => {
    const fen = getRegion('gloomfen');
    for (const point of Object.values(PATHS).flat()) {
      expect(poolDistance(point), JSON.stringify(point)).toBeGreaterThan(0.5);
    }
    for (const { a } of FEN_POOLS) {
      expect(distance(a, fen.center)).toBeLessThan(fen.radius);
      expect(waterDistance(a)).toBeGreaterThan(3);
    }
    expect(poolDistance(PLAYER_SPAWN)).toBe(Infinity);
  });

  it('have nothing growing in them but reeds', () => {
    for (const [kind, plants] of Object.entries(WORLD_VEGETATION)) {
      for (const plant of plants) expect(poolDistance(plant), kind).toBeGreaterThan(0);
    }
    expect(FEN_REEDS.length).toBeGreaterThan(80);
    for (const reed of FEN_REEDS) expect(poolDistance(reed)).toBeLessThan(0);
  });
});

describe('the graveyard', () => {
  it('keeps the graves inside the walls, off the path and apart', () => {
    for (const grave of GRAVES) {
      expect(distance(grave, GRAVEYARD.center)).toBeLessThan(GRAVEYARD.radius);
      expect(worldPathDistance(grave)).toBeGreaterThan(1.2);
      for (const other of GRAVES) {
        if (other !== grave) expect(distance(grave, other)).toBeGreaterThan(1);
      }
    }
  });
});
