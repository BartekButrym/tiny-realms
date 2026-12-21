import { facingFromDirection, type Interactable } from '@tiny-realms/engine';

/** Every interactive object of Forgotten Forest has exactly one of these ids. */
export type InteractableId = 'ranger' | 'goblin' | 'camp_chest';

export type ForestInteractable = Interactable<InteractableId> & {
  /** Name shown in the interaction hint and the dialogue panel. */
  readonly name: string;
  /** Verb of the interaction hint, e.g. "E — Rozmawiaj". */
  readonly promptLabel: string;
  /** Default heading of the model (0 faces +Z, PI / 2 faces +X). */
  readonly facing: number;
};

/**
 * Interactive objects of Forgotten Forest. Positions are in map units (see
 * scene/forest/layout.ts): the camp is the clearing around (3, 3), the ruins site is
 * around (-7, -7). The camera looks from +X/+Z, so facing +X/+Z shows a model's front.
 */
export const FOREST_INTERACTABLES: readonly ForestInteractable[] = [
  {
    id: 'ranger',
    type: 'npc',
    name: 'Leśniczy',
    promptLabel: 'Rozmawiaj',
    // Beside the camp centre (the future campfire), a few steps from the spawn point.
    position: { x: 3.9, z: 2.9 },
    facing: facingFromDirection({ x: -0.4, z: 1 }),
    interactionRange: 1.6,
    collisionRadius: 0.35,
  },
  {
    id: 'camp_chest',
    type: 'chest',
    name: 'Stara skrzynia',
    promptLabel: 'Zbadaj',
    position: { x: 1.6, z: 4.4 },
    facing: facingFromDirection({ x: 0.6, z: 1 }),
    interactionRange: 1.5,
    collisionRadius: 0.45,
  },
  {
    id: 'goblin',
    type: 'enemy',
    name: 'Goblin',
    promptLabel: 'Rozmawiaj',
    // Inside the ruins site, just off the end of the path, watching the way in.
    position: { x: -7.8, z: -7.6 },
    facing: facingFromDirection({ x: 1.6, z: 0.7 }),
    interactionRange: 1.8,
    collisionRadius: 0.35,
  },
];

const BY_ID = new Map(FOREST_INTERACTABLES.map((object) => [object.id, object]));

export function getInteractable(id: InteractableId): ForestInteractable {
  const object = BY_ID.get(id);
  if (!object) throw new Error(`Unknown interactable "${id}"`);
  return object;
}
