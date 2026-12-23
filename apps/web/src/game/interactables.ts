import {
  facingFromDirection,
  type Interactable,
  type QuestId,
  type Vec2,
} from '@tiny-realms/engine';
import type { GameMasterNpcId } from '@tiny-realms/shared';
import { CAMPFIRE_POSITION } from '../scene/forest/props';
import { MIRA_INN_SPOT } from './world/birchford';
import {
  CROWN_SPOT,
  GHOST_GRAVE,
  GHOST_SPOT,
  GUARD_SPOT,
  MEDALLION_SPOT,
  MIRA_SPOT,
} from './world/gloomfen';
import { CYCLOPS_SPOT, SHAFT_SPOT } from './world/greyridge';
import { CRAB_SPOT, FISHING_SPOT } from './world/mirrorLake';
import { BRIDGE } from './world/water';

/** The people of Birchford and Mirror Lake; they give the later quests. */
export type VillagerId = Extract<
  GameMasterNpcId,
  'elder' | 'innkeeper' | 'blacksmith' | 'fisherman'
>;

/** What E opens a conversation with. */
export type ConversationId =
  | 'ranger'
  | 'goblin'
  | 'camp_chest'
  | 'campfire'
  | 'broken_bridge'
  | 'pier_crabs'
  | 'island_mushrooms'
  | 'fallen_trunk'
  /** Mira on her island; back at the inn she is `mira`. */
  | 'mira_trapped'
  | 'mira'
  | 'fen_ghost'
  | 'ghost_grave'
  | 'silent_mine'
  | 'mine_shaft'
  | VillagerId;

/** What E simply takes; the ids are those of the engine's `QuestPickup`. */
export type PickupObjectId = 'timber_bridge' | 'timber_ruins' | 'timber_road' | 'ghost_medallion';

/** Every interactive object of the world has exactly one of these ids. */
export type InteractableId = ConversationId | PickupObjectId;

type WorldObject<Id extends InteractableId> = Interactable<Id> & {
  /** Name shown in the interaction hint and the dialogue panel. */
  readonly name: string;
  /** Verb of the interaction hint, e.g. "E — Talk". */
  readonly promptLabel: string;
  /** Default heading of the model (0 faces +Z, PI / 2 faces +X). */
  readonly facing: number;
  /**
   * How much room it takes on the ground: for the ring around it and the grass under it. Only needed
   * for what does not block the way.
   */
  readonly footprint?: number;
};

/** Something to take from the ground for a quest. */
export type PickupObject = WorldObject<PickupObjectId> & {
  readonly questId: QuestId;
  readonly looks: 'timber' | 'medallion';
};

export type WorldInteractable = WorldObject<ConversationId> | PickupObject;

export const footprintOf = ({ footprint, collisionRadius }: WorldInteractable): number =>
  footprint ?? collisionRadius;

const villager = (
  id: VillagerId,
  name: string,
  position: Vec2,
  facing: Vec2,
): WorldObject<VillagerId> => ({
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

const timber = (id: PickupObjectId, position: Vec2, facing: number): PickupObject => ({
  id,
  type: 'item',
  name: 'Bundle of timber',
  promptLabel: 'Take',
  questId: 'broken_bridge',
  looks: 'timber',
  position,
  facing,
  interactionRange: 1.3,
  collisionRadius: 0,
  footprint: 0.65,
});

/** They lie where no tree stands between them and the camera (tested). */
export const PICKUP_OBJECTS: readonly PickupObject[] = [
  // On this bank of the river, a few steps from the bridge.
  timber('timber_bridge', { x: -15, z: -20 }, 0.5),
  // West of the ruins, on the way to the bridge.
  timber('timber_ruins', { x: -13.5, z: -7.5 }, 1.9),
  // By the road from the camp to Birchford.
  timber('timber_road', { x: 16.5, z: 12 }, -0.6),
  // In the south-west of Gloomfen, off the paths; the ghost says where.
  {
    id: 'ghost_medallion',
    type: 'item',
    name: 'Tarnished medallion',
    promptLabel: 'Take',
    questId: 'fen_lights',
    looks: 'medallion',
    position: MEDALLION_SPOT,
    facing: facingFromDirection({ x: 1, z: 1 }),
    interactionRange: 1.3,
    collisionRadius: 0,
    footprint: 0.45,
  },
];

const PICKUP_IDS: ReadonlySet<string> = new Set(PICKUP_OBJECTS.map(({ id }) => id));

export function isPickupObject(object: WorldInteractable): object is PickupObject {
  return PICKUP_IDS.has(object.id);
}

/** The near end of the broken bridge, at the edge of the water. */
const BRIDGE_END: Vec2 = {
  x: BRIDGE.center.x - BRIDGE.across.x * 2,
  z: BRIDGE.center.z - BRIDGE.across.z * 2,
};

/**
 * Interactive objects of the world. Not all of them are there all the time: `activeInteractables`
 * (world/worldMap.ts) knows which. Positions are in map units: the camp is the clearing around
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
  {
    id: 'broken_bridge',
    type: 'thing',
    name: 'Broken bridge',
    promptLabel: 'Examine',
    position: BRIDGE_END,
    facing: 0,
    interactionRange: 1.7,
    // The water blocks already.
    collisionRadius: 0,
    footprint: 0.6,
  },
  {
    // The two crabs together; where each of them stands is in world/enemies.ts.
    id: 'pier_crabs',
    type: 'enemy',
    name: 'Two crabs',
    promptLabel: 'Approach',
    position: CRAB_SPOT,
    facing: 0,
    interactionRange: 2,
    // Like the free-roaming enemies, they do not block the way.
    collisionRadius: 0,
    footprint: 0.95,
  },
  {
    // The two mushrooms together. They fill the neck, so nobody gets to the island past them.
    id: 'island_mushrooms',
    type: 'enemy',
    name: 'Two poisonous mushrooms',
    promptLabel: 'Approach',
    position: GUARD_SPOT,
    facing: 0,
    interactionRange: 2,
    collisionRadius: 0.95,
  },
  {
    id: 'fallen_trunk',
    type: 'thing',
    name: 'Fallen tree',
    promptLabel: 'Examine',
    position: CROWN_SPOT,
    facing: 0,
    interactionRange: 1.4,
    collisionRadius: 0,
    footprint: 0.6,
  },
  {
    id: 'mira_trapped',
    type: 'npc',
    name: 'Mira',
    promptLabel: 'Talk',
    position: MIRA_SPOT,
    // Over the trunk, towards the neck.
    facing: facingFromDirection({ x: 1, z: -1 }),
    interactionRange: 1.75,
    // The trunk already keeps the hero away.
    collisionRadius: 0,
    footprint: 0.35,
  },
  {
    id: 'mira',
    type: 'npc',
    name: 'Mira',
    promptLabel: 'Talk',
    position: MIRA_INN_SPOT,
    facing: facingFromDirection({ x: 0.3, z: 1 }),
    interactionRange: 1.6,
    collisionRadius: 0.35,
  },
  {
    id: 'fen_ghost',
    type: 'enemy',
    name: 'Ghost',
    promptLabel: 'Approach',
    position: GHOST_SPOT,
    facing: facingFromDirection({ x: 1, z: 1 }),
    interactionRange: 1.8,
    // Nobody bumps into a ghost.
    collisionRadius: 0,
    footprint: 0.6,
  },
  {
    id: 'ghost_grave',
    type: 'thing',
    name: 'Nameless grave',
    promptLabel: 'Examine',
    position: GHOST_GRAVE,
    facing: 0,
    interactionRange: 1.4,
    // The cross blocks already, and the mound can be walked over.
    collisionRadius: 0,
    footprint: 0.6,
  },
  {
    // The cyclops with its two skulls.
    id: 'silent_mine',
    type: 'enemy',
    name: 'Wounded cyclops',
    promptLabel: 'Approach',
    position: CYCLOPS_SPOT,
    facing: 0,
    interactionRange: 2.3,
    collisionRadius: 0.8,
  },
  {
    id: 'mine_shaft',
    type: 'thing',
    name: 'Old shaft',
    promptLabel: 'Examine',
    position: SHAFT_SPOT,
    facing: 0,
    interactionRange: 1.4,
    collisionRadius: 0,
    footprint: 0.6,
  },
  ...PICKUP_OBJECTS,
];

const BY_ID = new Map(WORLD_INTERACTABLES.map((object) => [object.id, object]));

export function getInteractable(id: InteractableId): WorldInteractable {
  const object = BY_ID.get(id);
  if (!object) throw new Error(`Unknown interactable "${id}"`);
  return object;
}
