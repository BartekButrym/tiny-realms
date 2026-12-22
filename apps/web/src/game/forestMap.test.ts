import { describe, expect, it } from 'vitest';
import {
  PLAYER_MOVEMENT,
  createActorMovement,
  isPositionFree,
  stepMovement,
  type ActorMovement,
  type Vec2,
} from '@tiny-realms/engine';
import { PATH_POINTS, RUINS_SITE, clearingDistance } from '../scene/forest/layout';
import { PLAYER_SPAWN } from './forestMap';
import { WORLD_COLLISION_MAP, WORLD_VEGETATION } from './world/worldMap';

const DT = 1 / 60;
const { radius } = PLAYER_MOVEMENT;

/** Holds a direction towards `target` until it is reached or `maxSeconds` elapse. */
function walkTo(actor: ActorMovement, target: Vec2, maxSeconds = 10): ActorMovement {
  let current = actor;
  for (let t = 0; t < maxSeconds; t += DT) {
    const dx = target.x - current.position.x;
    const dz = target.z - current.position.z;
    if (Math.hypot(dx, dz) < 0.05) break;
    current = stepMovement(current, { x: dx, z: dz }, DT, WORLD_COLLISION_MAP, PLAYER_MOVEMENT);
  }
  return current;
}

describe('Forgotten Forest on the collision map', () => {
  it('spawns the hero on the clearing, on free ground', () => {
    expect(clearingDistance(PLAYER_SPAWN)).toBeLessThan(0);
    expect(isPositionFree(PLAYER_SPAWN, radius, WORLD_COLLISION_MAP)).toBe(true);
  });

  it('blocks movement at trees and rocks', () => {
    const { obstacles } = WORLD_COLLISION_MAP;
    expect(obstacles.length).toBeGreaterThan(100);
    // Every rock inside the playable area has a collider.
    const insideRocks = WORLD_VEGETATION.rocks.filter(
      (r) => Math.max(Math.abs(r.x), Math.abs(r.z)) < 12,
    );
    for (const rock of insideRocks) {
      expect(obstacles.some((o) => 'x' in o && o.x === rock.x && o.z === rock.z)).toBe(true);
    }
  });

  it('keeps the whole path from the camp to the ruins walkable', () => {
    for (const point of PATH_POINTS) {
      expect(isPositionFree(point, radius, WORLD_COLLISION_MAP), JSON.stringify(point)).toBe(true);
    }
  });

  it('lets the hero walk from the camp to the ruins along the path', () => {
    let hero = createActorMovement(PLAYER_SPAWN);
    for (const point of PATH_POINTS) {
      hero = walkTo(hero, point);
    }
    hero = walkTo(hero, RUINS_SITE.center);
    expect(
      Math.hypot(hero.position.x - RUINS_SITE.center.x, hero.position.z - RUINS_SITE.center.z),
    ).toBeLessThan(0.1);
  });

  it('stops the hero at the forest wall instead of letting it walk through', () => {
    // Straight towards the dense forest in the far +X/-Z corner.
    const hero = walkTo(createActorMovement(PLAYER_SPAWN), { x: 11, z: -11 }, 20);
    expect(isPositionFree(hero.position, radius, WORLD_COLLISION_MAP)).toBe(true);
    expect(Math.hypot(hero.position.x - 11, hero.position.z + 11)).toBeGreaterThan(1);
  });
});

describe('collision map and the game state', () => {
  it('lets the hero walk through where a defeated goblin stood', async () => {
    const { createInitialGameState } = await import('@tiny-realms/engine');
    const { activeInteractables, collisionMapFor } = await import('./world/worldMap');
    const { getInteractable } = await import('./interactables');
    const { withEnemyHp } = await import('../test/enemies');
    const alive = createInitialGameState();
    const dead = withEnemyHp(alive, 'goblin', 0);
    const spot = getInteractable('goblin').position;

    expect(isPositionFree(spot, radius, collisionMapFor(alive, 'broken'))).toBe(false);
    expect(isPositionFree(spot, radius, collisionMapFor(dead, 'broken'))).toBe(true);
    expect(activeInteractables(dead).map((object) => object.id)).not.toContain('goblin');
    expect(collisionMapFor(alive, 'broken')).toBe(WORLD_COLLISION_MAP);
  });
});
