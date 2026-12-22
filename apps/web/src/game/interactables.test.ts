import { describe, expect, it } from 'vitest';
import {
  PLAYER_MOVEMENT,
  createActorMovement,
  findNearestInteractable,
  isPositionFree,
  stepMovement,
  type ActorMovement,
  type Vec2,
} from '@tiny-realms/engine';
import { createForestObstacles } from '../scene/forest/colliders';
import { PATH_POINTS, clearingDistance, ruinsDistance } from '../scene/forest/layout';
import { QUESTS, createInitialGameState } from '@tiny-realms/engine';
import { conversationFor } from './dialogue/conversations';
import { PLAYER_SPAWN } from './forestMap';
import { WORLD_BOUNDS } from './world/regions';
import { WORLD_COLLISION_MAP, WORLD_VEGETATION } from './world/worldMap';
import {
  PICKUP_OBJECTS,
  WORLD_INTERACTABLES,
  footprintOf,
  getInteractable,
  isPickupObject,
  type InteractableId,
} from './interactables';

const DT = 1 / 60;
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

describe('interactable objects of the world', () => {
  it('have unique ids and the planned types', () => {
    const ids = WORLD_INTERACTABLES.map((object) => object.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.fromEntries(WORLD_INTERACTABLES.map((o) => [o.id, o.type]))).toEqual({
      ranger: 'npc',
      goblin: 'enemy',
      camp_chest: 'chest',
      campfire: 'rest',
      elder: 'npc',
      innkeeper: 'npc',
      blacksmith: 'npc',
      fisherman: 'npc',
      broken_bridge: 'thing',
      pier_crabs: 'enemy',
      island_mushrooms: 'enemy',
      fallen_trunk: 'thing',
      mira_trapped: 'npc',
      mira: 'npc',
      fen_ghost: 'enemy',
      ghost_grave: 'thing',
      silent_mine: 'enemy',
      mine_shaft: 'thing',
      timber_bridge: 'item',
      timber_ruins: 'item',
      timber_road: 'item',
      ghost_medallion: 'item',
    });
  });

  it('each have a conversation with a way out', () => {
    const state = createInitialGameState();
    for (const object of WORLD_INTERACTABLES) {
      if (isPickupObject(object)) continue;
      const { lines, choices } = conversationFor(object.id, state);
      expect(lines.length).toBeGreaterThan(0);
      expect(choices.some((choice) => choice.effect.type === 'close')).toBe(true);
    }
  });

  it('places the ranger and the chest in the camp and the goblin by the ruins', () => {
    expect(clearingDistance(getInteractable('ranger').position)).toBeLessThan(0);
    expect(clearingDistance(getInteractable('camp_chest').position)).toBeLessThan(0);
    expect(ruinsDistance(getInteractable('goblin').position)).toBeLessThan(0);
  });

  it('does not place objects inside trees, rocks or each other', () => {
    const forest = createForestObstacles(WORLD_VEGETATION, WORLD_BOUNDS);
    for (const object of WORLD_INTERACTABLES) {
      if (object.collisionRadius === 0) continue;
      // The fire burns in the middle of the camp: between it and the others the hero must fit.
      const byTheFire = object.id === 'campfire';
      expect(
        isPositionFree(object.position, object.collisionRadius, {
          ...WORLD_COLLISION_MAP,
          obstacles: forest,
        }),
        object.id,
      ).toBe(true);
      for (const other of WORLD_INTERACTABLES) {
        if (other === object) continue;
        const needed =
          byTheFire || other.id === 'campfire'
            ? object.collisionRadius + PLAYER_MOVEMENT.radius * 2
            : object.interactionRange;
        expect(distance(object.position, other.position)).toBeGreaterThan(
          needed + other.collisionRadius,
        );
      }
    }
  });

  it('are the pickups of the engine, each lying free and in view', () => {
    const pickups = Object.values(QUESTS).flatMap((quest) =>
      quest.pickups.map(({ id }) => ({ id, questId: quest.id })),
    );
    expect(PICKUP_OBJECTS.map(({ id, questId }) => ({ id, questId }))).toEqual(pickups);

    const { pines, broadleaf, deadTrees, birches, maples, rocks, bushes } = WORLD_VEGETATION;
    const plants = [pines, broadleaf, deadTrees, birches, maples, rocks, bushes].flat();
    for (const object of PICKUP_OBJECTS) {
      const { x, z } = object.position;
      const room = footprintOf(object) + PLAYER_MOVEMENT.radius;
      expect(isPositionFree(object.position, room, WORLD_COLLISION_MAP), object.id).toBe(true);
      for (const plant of plants) {
        // The camera looks from +X/+Z.
        const towardsCamera = (plant.x - x + plant.z - z) * Math.SQRT1_2;
        const aside = Math.abs((plant.x - x - (plant.z - z)) * Math.SQRT1_2);
        const inFront = towardsCamera > 0 && towardsCamera < 4 && aside < 0.7;
        expect(inFront, `${object.id} behind ${plant.x}, ${plant.z}`).toBe(false);
      }
    }
  });

  it('can be interacted with from outside their colliders', () => {
    for (const object of WORLD_INTERACTABLES) {
      expect(object.interactionRange, object.id).toBeGreaterThan(
        object.collisionRadius + PLAYER_MOVEMENT.radius + 0.5,
      );
    }
  });

  it('keeps the hero out of range at the spawn point', () => {
    expect(findNearestInteractable(PLAYER_SPAWN, WORLD_INTERACTABLES)).toBeNull();
  });

  /** Walks the route until `id` becomes the nearest interactable object. */
  function walkUntilInRange(route: readonly Vec2[], id: InteractableId): ActorMovement {
    let hero = createActorMovement(PLAYER_SPAWN);
    for (const target of route) {
      for (let t = 0; t < 15; t += DT) {
        if (findNearestInteractable(hero.position, WORLD_INTERACTABLES)?.id === id) return hero;
        const dx = target.x - hero.position.x;
        const dz = target.z - hero.position.z;
        if (Math.hypot(dx, dz) < 0.05) break;
        hero = stepMovement(hero, { x: dx, z: dz }, DT, WORLD_COLLISION_MAP, PLAYER_MOVEMENT);
      }
    }
    return hero;
  }

  it.each<[InteractableId, () => readonly Vec2[]]>([
    ['ranger', () => [getInteractable('ranger').position]],
    ['camp_chest', () => [getInteractable('camp_chest').position]],
    ['campfire', () => [getInteractable('campfire').position]],
    ['goblin', () => [...PATH_POINTS, getInteractable('goblin').position]],
  ])('lets the hero walk from the spawn point into range of %s', (id, route) => {
    const hero = walkUntilInRange(route(), id);
    expect(findNearestInteractable(hero.position, WORLD_INTERACTABLES)?.id).toBe(id);
    expect(isPositionFree(hero.position, PLAYER_MOVEMENT.radius, WORLD_COLLISION_MAP)).toBe(true);
  });

  it('blocks the hero from walking through an NPC', () => {
    const ranger = getInteractable('ranger');
    let hero = createActorMovement(PLAYER_SPAWN);
    for (let t = 0; t < 5; t += DT) {
      const direction = {
        x: ranger.position.x - hero.position.x,
        z: ranger.position.z - hero.position.z,
      };
      hero = stepMovement(hero, direction, DT, WORLD_COLLISION_MAP, PLAYER_MOVEMENT);
    }
    expect(distance(hero.position, ranger.position)).toBeGreaterThanOrEqual(
      ranger.collisionRadius + PLAYER_MOVEMENT.radius - 1e-6,
    );
  });
});
