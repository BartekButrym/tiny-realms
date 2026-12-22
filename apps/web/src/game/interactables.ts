import { facingFromDirection, type Interactable, type Vec2 } from '@tiny-realms/engine';
import { CAMPFIRE_POSITION } from '../scene/forest/props';
import { FISHING_SPOT } from './world/mirrorLake';

/** The people of Birchford and Mirror Lake; they give the later quests. */
export type VillagerId = 'elder' | 'innkeeper' | 'blacksmith' | 'fisherman';

/** Every interactive object of the world has exactly one of these ids. */
export type InteractableId = 'ranger' | 'goblin' | 'camp_chest' | 'campfire' | VillagerId;

export type WorldInteractable = Interactable<InteractableId> & {
  /** Name shown in the interaction hint and the dialogue panel. */
  readonly name: string;
  /** Verb of the interaction hint, e.g. "E — Talk". */
  readonly promptLabel: string;
  /** Default heading of the model (0 faces +Z, PI / 2 faces +X). */
  readonly facing: number;
};

const villager = (
  id: VillagerId,
  name: string,
  position: Vec2,
  facing: Vec2,
): WorldInteractable & { readonly id: VillagerId } => ({
  id,
  type: 'npc',
  name,
  promptLabel: 'Talk',
  position,
  facing: facingFromDirection(facing),
  interactionRange: 1.6,
  collisionRadius: 0.35,
});

/** The villagers stand in front of the buildings, never behind one (tested). */
export const VILLAGERS = [
  // On the square, by the well.
  villager('elder', 'Village elder', { x: 32.4, z: 29.6 }, { x: 0.3, z: 1 }),
  // Beside the porch of the inn.
  villager('innkeeper', 'Innkeeper', { x: 31.6, z: 21.4 }, { x: 0.2, z: 1 }),
  // At the anvil in front of the workshop.
  villager('blacksmith', 'Blacksmith', { x: 28, z: 34.9 }, { x: 1, z: 0.6 }),
  // Near the end of the pier, looking along the lake.
  villager('fisherman', 'Fisherman', FISHING_SPOT, { x: 1, z: 0.15 }),
] as const;

/**
 * Interactive objects of the world. Positions are in map units: the camp is the clearing around
 * (3, 3), the ruins site is around (-7, -7) (see scene/forest/layout.ts); Birchford and Mirror
 * Lake are in game/world. The camera looks from +X/+Z, so facing +X/+Z shows a model's front.
 */
export const WORLD_INTERACTABLES: readonly WorldInteractable[] = [
  {
    id: 'ranger',
    type: 'npc',
    name: 'Ranger',
    promptLabel: 'Talk',
    // Beside the camp centre (the future campfire), a few steps from the spawn point.
    position: { x: 3.9, z: 2.9 },
    facing: facingFromDirection({ x: -0.4, z: 1 }),
    interactionRange: 1.6,
    collisionRadius: 0.35,
  },
  {
    id: 'camp_chest',
    type: 'chest',
    name: 'Old chest',
    promptLabel: 'Examine',
    position: { x: 1.6, z: 4.4 },
    facing: facingFromDirection({ x: 0.6, z: 1 }),
    interactionRange: 1.5,
    collisionRadius: 0.45,
  },
  {
    id: 'campfire',
    type: 'rest',
    name: 'Campfire',
    promptLabel: 'Rest',
    position: CAMPFIRE_POSITION,
    facing: 0,
    interactionRange: 1.4,
    // As wide as its stones (scene/forest/props.ts).
    collisionRadius: 0.5,
  },
  {
    id: 'goblin',
    type: 'enemy',
    name: 'Goblin',
    promptLabel: 'Talk',
    // Inside the ruins site, just off the end of the path, watching the way in.
    position: { x: -7.8, z: -7.6 },
    facing: facingFromDirection({ x: 1.6, z: 0.7 }),
    interactionRange: 1.8,
    collisionRadius: 0.35,
  },
  ...VILLAGERS,
];

const BY_ID = new Map(WORLD_INTERACTABLES.map((object) => [object.id, object]));

export function getInteractable(id: InteractableId): WorldInteractable {
  const object = BY_ID.get(id);
  if (!object) throw new Error(`Unknown interactable "${id}"`);
  return object;
}
