import type { Vec2 } from '../movement/types';

/**
 * Kind of interactive map object. The type decides what an interaction means for the rules
 * (talk to an NPC, confront an enemy, open a chest, rest, take an item, look at a thing); the id
 * names one concrete object.
 */
export type InteractableType = 'npc' | 'enemy' | 'chest' | 'rest' | 'item' | 'thing';

/** A map object the player can interact with by pressing E when standing close to it. */
export type Interactable<Id extends string = string> = {
  /** Unique, stable identifier (e.g. `ranger`); game state and dialogue refer to it. */
  readonly id: Id;
  readonly type: InteractableType;
  /** Centre of the object on the ground plane. */
  readonly position: Vec2;
  /**
   * The player can interact while the distance between its centre and the object's centre is
   * at most this many map units. Must exceed `collisionRadius` plus the player radius, or the
   * object could never be reached.
   */
  readonly interactionRange: number;
  /** Radius of the circle that blocks movement around the object; 0 for one that does not block. */
  readonly collisionRadius: number;
};
