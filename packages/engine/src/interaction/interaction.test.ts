import { describe, expect, it } from 'vitest';
import { findNearestInteractable, interactableObstacles } from './interaction';
import type { Interactable } from './types';

const object = (
  id: string,
  x: number,
  z: number,
  interactionRange = 1.5,
  type: Interactable['type'] = 'npc',
): Interactable => ({ id, type, position: { x, z }, interactionRange, collisionRadius: 0.4 });

describe('findNearestInteractable', () => {
  it('returns null when there are no objects', () => {
    expect(findNearestInteractable({ x: 0, z: 0 }, [])).toBeNull();
  });

  it('returns null when every object is out of range', () => {
    const objects = [object('ranger', 3, 0), object('chest', 0, -2)];
    expect(findNearestInteractable({ x: 0, z: 0 }, objects)).toBeNull();
  });

  it('returns the object in range', () => {
    const chest = object('chest', 1, 1);
    expect(findNearestInteractable({ x: 0, z: 0 }, [object('ranger', 5, 5), chest])).toBe(chest);
  });

  it('picks the closest of several objects in range', () => {
    const near = object('goblin', 0.9, 0, 1.5, 'enemy');
    const far = object('ranger', 0, 1.2);
    expect(findNearestInteractable({ x: 0, z: 0 }, [far, near])).toBe(near);
    expect(findNearestInteractable({ x: 0, z: 0 }, [near, far])).toBe(near);
  });

  it("uses each object's own interaction range", () => {
    const smallRange = object('chest', 1, 0, 0.8, 'chest');
    const largeRange = object('ranger', 0, 1.8, 2);
    // The chest is closer, but the hero stands outside its range.
    expect(findNearestInteractable({ x: 0, z: 0 }, [smallRange, largeRange])).toBe(largeRange);
  });

  it('includes an object exactly at the edge of its range', () => {
    const edge = object('ranger', 1.5, 0);
    expect(findNearestInteractable({ x: 0, z: 0 }, [edge])).toBe(edge);
    expect(findNearestInteractable({ x: -0.001, z: 0 }, [edge])).toBeNull();
  });

  it('resolves equal distances by id, independently of the list order', () => {
    const a = object('a_chest', 1, 0);
    const b = object('b_ranger', -1, 0);
    expect(findNearestInteractable({ x: 0, z: 0 }, [a, b])).toBe(a);
    expect(findNearestInteractable({ x: 0, z: 0 }, [b, a])).toBe(a);
  });
});

describe('interactableObstacles', () => {
  it('turns every object into a blocking circle', () => {
    expect(interactableObstacles([object('ranger', 2, -3)])).toEqual([
      { x: 2, z: -3, radius: 0.4 },
    ]);
  });
});
