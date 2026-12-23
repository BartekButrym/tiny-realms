import {
  ENEMY_PROFILES,
  FOLLOW,
  enemyState,
  hasEnemyLeft,
  isEnemyStanding,
  patrolPosition,
  standingEnemies,
  type EncounterId,
  type EnemyId,
  type EnemyProfile,
  type GameState,
  type PatrolRoute,
  type Vec2,
} from '@tiny-realms/engine';
import { GHOST_GRAVE, GHOST_SPOT, GUARD_EXIT, GUARD_SIDE, GUARD_SPOT } from './gloomfen';
import { CYCLOPS_SPOT, SHAFT_EXIT, besideCyclops } from './greyridge';
import { CRAB_SPOT } from './mirrorLake';
import type { PlaceId } from './places';

/**
 * Where the free-roaming enemies are (docs/EXPANSION.md, section 10). Who they are and how they
 * fight is in the engine (`ENCOUNTERS`). Each group stands or walks to and fro on a short route off
 * the paths, so whoever keeps to them can pass; tests check that and that the ground is free.
 */
type EnemyGroup = {
  readonly encounterId: EncounterId;
  /** The place whose models these are loaded with. */
  readonly place: PlaceId;
  /** Each enemy with its place in the group. */
  readonly members: readonly { readonly id: EnemyId; readonly offset: Vec2 }[];
};

export type RoamingGroup = EnemyGroup & { readonly route: PatrolRoute };

/**
 * Enemies of a quest, standing where the quest needs them. They never notice the hero by themselves:
 * the hero walks up to them (their object in `interactables.ts`), and a conversation says what can
 * be done about them.
 */
export type QuestGroup = EnemyGroup & {
  readonly spot: Vec2;
  /** Where they go, out of sight, when they leave without a fight. */
  readonly exit: Vec2;
  /** What closes over them: the water on the way, or the grave or the shaft at the exit. */
  readonly sinksInto: 'water' | 'grave' | 'shaft';
};

const member = (id: EnemyId, x: number, z: number) => ({ id, offset: { x, z } });

export const ROAMING_GROUPS: readonly RoamingGroup[] = [
  {
    // The woods by Mirror Lake, away from the fisherman.
    encounterId: 'lake_crabs',
    place: 'mirror_lake',
    route: [
      { x: 25.5, z: -22.5 },
      { x: 27.25, z: -19.5 },
    ],
    members: [member('lake_crab_1', -0.5, -0.4), member('lake_crab_2', 0.6, 0.5)],
  },
  {
    // Between the pools south of the path that leads into Gloomfen.
    encounterId: 'fen_mushrooms',
    place: 'gloomfen',
    route: [
      { x: -21.75, z: 35 },
      { x: -17.5, z: 37.5 },
    ],
    members: [member('fen_mushroom_1', -0.6, 0), member('fen_mushroom_2', 0.6, 0.3)],
  },
  {
    // Behind the graveyard.
    encounterId: 'fen_bats',
    place: 'gloomfen',
    route: [
      { x: -48.5, z: 29.5 },
      { x: -46, z: 33.75 },
    ],
    members: [
      member('fen_bat_1', 0, -0.8),
      member('fen_bat_2', -0.8, 0.3),
      member('fen_bat_3', 0.6, 0.5),
    ],
  },
  {
    // In the woods before the canyon of Greyridge.
    encounterId: 'ridge_bats',
    place: 'greyridge',
    route: [
      { x: -26, z: -24 },
      { x: -30.75, z: -22.75 },
    ],
    members: [
      member('ridge_skull', 0, 0),
      member('ridge_bat_1', -0.7, -0.7),
      member('ridge_bat_2', 0.8, -0.5),
    ],
  },
  {
    // The side chamber of the mine: the passage itself is the main path.
    encounterId: 'mine_skulls',
    place: 'greyridge',
    route: [{ x: -31.5, z: -42.75 }],
    members: [
      member('mine_skull_1', -0.75, -0.5),
      member('mine_skull_2', 0.75, 0),
      member('mine_bat', 0, 0.75),
    ],
  },
];

export const QUEST_GROUPS: readonly QuestGroup[] = [
  {
    // At the fisherman's crates. They leave through the shallows.
    encounterId: 'pier_crabs',
    place: 'mirror_lake',
    spot: CRAB_SPOT,
    exit: { x: 40.3, z: -24.5 },
    sinksInto: 'water',
    members: [member('pier_crab_1', -0.55, 0.15), member('pier_crab_2', 0.6, -0.25)],
  },
  {
    // On the neck of Mira's island. They sink into the pool beside it.
    encounterId: 'island_mushrooms',
    place: 'gloomfen',
    spot: GUARD_SPOT,
    exit: GUARD_EXIT,
    sinksInto: 'water',
    members: [
      member('island_mushroom_1', GUARD_SIDE.x, GUARD_SIDE.z),
      member('island_mushroom_2', -GUARD_SIDE.x, -GUARD_SIDE.z),
    ],
  },
  {
    // In the graveyard. It goes back into its grave.
    encounterId: 'fen_ghost',
    place: 'gloomfen',
    spot: GHOST_SPOT,
    exit: GHOST_GRAVE,
    sinksInto: 'grave',
    members: [member('fen_ghost', 0, 0)],
  },
  {
    // At the end of the mine. They flee down the shaft they came from.
    encounterId: 'silent_mine',
    place: 'greyridge',
    spot: CYCLOPS_SPOT,
    exit: SHAFT_EXIT,
    sinksInto: 'shaft',
    members: [
      member('mine_cyclops', 0, 0),
      { id: 'arena_skull_1', offset: besideCyclops(-1.45, 0.6) },
      { id: 'arena_skull_2', offset: besideCyclops(1.45, 0.4) },
    ],
  },
];

const QUEST_GROUP_OF = new Map(
  QUEST_GROUPS.flatMap((group) => group.members.map((one) => [one.id, { group, one }] as const)),
);

/** Every enemy that is drawn at a place; the goblin is one of the characters instead. */
export const enemiesAt = (place: PlaceId): readonly EnemyId[] =>
  [...ROAMING_GROUPS, ...QUEST_GROUPS]
    .filter((group) => group.place === place)
    .flatMap(({ members }) => members.map(({ id }) => id));

/** Where an enemy of a quest goes when it leaves, and into what; null for one that never does. */
export function exitOf(
  id: EnemyId,
): { readonly at: Vec2; readonly sinksInto: QuestGroup['sinksInto'] } | null {
  const found = QUEST_GROUP_OF.get(id);
  if (!found) return null;
  const { group, one } = found;
  const { exit, sinksInto } = group;
  // A shaft is narrow: one after another, all go down in the same place.
  if (sinksInto !== 'water') return { at: exit, sinksInto };
  return { at: { x: exit.x + one.offset.x, z: exit.z + one.offset.z }, sinksInto };
}

const GROUP_OF = new Map(
  ROAMING_GROUPS.flatMap((group) => group.members.map(({ id }) => [id, group] as const)),
);

export type Aggressive = Extract<EnemyProfile['behaviour'], { type: 'aggressive' }>;

/** The behaviour of a group is that of the first of its enemies. */
export function groupBehaviour(state: GameState, group: RoamingGroup): Aggressive {
  const [first] = group.members;
  const behaviour = first && ENEMY_PROFILES[enemyState(state, first.id).kind].behaviour;
  if (behaviour?.type !== 'aggressive') {
    throw new Error(`The group "${group.encounterId}" does not roam`);
  }
  return behaviour;
}

/**
 * Where an enemy is after `clock` seconds of play: on its route, or on its spot for one of a quest.
 * Null for the goblin, who is an object of its own.
 */
export function enemyPosition(state: GameState, id: EnemyId, clock: number): Vec2 | null {
  const ofQuest = QUEST_GROUP_OF.get(id);
  if (ofQuest) {
    const { group, one } = ofQuest;
    return { x: group.spot.x + one.offset.x, z: group.spot.z + one.offset.z };
  }
  const group = GROUP_OF.get(id);
  const offset = group?.members.find((one) => one.id === id)?.offset;
  if (!group || !offset) return null;
  const { patrolSpeed } = groupBehaviour(state, group);
  const at = patrolPosition(group.route, patrolSpeed, clock);
  return { x: at.x + offset.x, z: at.z + offset.z };
}

/** How much further than they notice the hero the hero can attack them first. */
export const FIRST_STRIKE_MARGIN = 1.2;
/** Further than any group can walk from the start of its route and still matter. */
const GROUP_REACH = 12;

export type GroupNear = {
  readonly encounterId: EncounterId;
  /** The group attacks a hero who is this close; otherwise the hero may attack first. */
  readonly noticed: boolean;
};

/** The nearest group that is still standing and within reach of the hero, or null. */
export function groupNear(state: GameState, hero: Vec2, clock: number): GroupNear | null {
  let nearest: GroupNear | null = null;
  let nearestDistance = Infinity;
  for (const group of ROAMING_GROUPS) {
    const [start] = group.route;
    if (Math.hypot(hero.x - start.x, hero.z - start.z) > GROUP_REACH) continue;
    const { noticeRange } = groupBehaviour(state, group);
    for (const { id } of group.members) {
      if (!isEnemyStanding(state, id) || hasEnemyLeft(state, id)) continue;
      const at = enemyPosition(state, id, clock);
      const distance = at ? Math.hypot(hero.x - at.x, hero.z - at.z) : Infinity;
      if (distance > noticeRange + FIRST_STRIKE_MARGIN || distance >= nearestDistance) continue;
      nearestDistance = distance;
      nearest = { encounterId: group.encounterId, noticed: distance <= noticeRange };
    }
  }
  return nearest;
}

/** How far from the hero the enemies stand in a fight, and how far apart around the hero. */
export const FIGHT_DISTANCE = 1.45;
const FIGHT_SPREAD = 0.95;
/** Enemies of a quest who are this far from the hero already fight from where they stand. */
const CLOSE_ENOUGH = { min: 1.1, max: 2.2 } as const;
const FULL_TURN = Math.PI * 2;
/** How much room a cyclops and anybody else takes in a fight, as a radius. */
const CYCLOPS_ROOM = 0.8;
const ROOM = 0.45;

export type Stances = Readonly<Record<EnemyId, Vec2>>;

/**
 * Where the enemies of an encounter step up to when a fight begins: side by side on
 * the side of the hero they came from. Only for the eye. Whoever finds no free ground there stays
 * where it is.
 */
export function fightStances(
  state: GameState,
  encounterId: EncounterId,
  hero: Vec2,
  clock: number,
  isFree: (p: Vec2) => boolean,
): Stances {
  const from = standingEnemies(state, encounterId).flatMap((id) => {
    const position = enemyPosition(state, id, clock);
    return position ? [{ id, position }] : [];
  });
  if (from.length === 0) return {};
  const middle = Math.atan2(
    from.reduce((sum, { position }) => sum + position.z - hero.z, 0),
    from.reduce((sum, { position }) => sum + position.x - hero.x, 0),
  );
  const side = (p: Vec2) => {
    const angle = Math.atan2(p.z - hero.z, p.x - hero.x) - middle;
    return angle - FULL_TURN * Math.round(angle / FULL_TURN);
  };
  // In the order they already stand in, so that nobody walks through another.
  const ordered = [...from].sort((a, b) => side(a.position) - side(b.position));

  const roomOf = (id: EnemyId) => (enemyState(state, id).kind === 'cyclops' ? CYCLOPS_ROOM : ROOM);
  const taken: { readonly at: Vec2; readonly room: number }[] = [];
  const stances: Record<EnemyId, Vec2> = {};
  ordered.forEach(({ id, position }, index) => {
    const wanted = middle + (index - (ordered.length - 1) / 2) * FIGHT_SPREAD;
    // The wanted spot first, then further and further to either side of it.
    const spots = Array.from({ length: 24 }, (_, step): Vec2 => {
      const turn = Math.ceil(step / 2) * (step % 2 === 0 ? 1 : -1) * (FULL_TURN / 24);
      return {
        x: hero.x + Math.cos(wanted + turn) * FIGHT_DISTANCE,
        z: hero.z + Math.sin(wanted + turn) * FIGHT_DISTANCE,
      };
    });
    const away = Math.hypot(position.x - hero.x, position.z - hero.z);
    const apart = (p: Vec2) =>
      taken.every(({ at, room }) => Math.hypot(at.x - p.x, at.z - p.z) > room + roomOf(id));
    const stays =
      QUEST_GROUP_OF.has(id) &&
      away >= CLOSE_ENOUGH.min &&
      away <= CLOSE_ENOUGH.max &&
      isFree(position) &&
      apart(position);
    const spot = (stays ? null : spots.find((p) => isFree(p) && apart(p))) ?? position;
    taken.push({ at: spot, room: roomOf(id) });
    stances[id] = spot;
  });
  return stances;
}

/**
 * Where Mira stands in a fight: at the side of the hero or behind them, never between them and the
 * enemies. The nearest such spot to where she is; without free ground there she stays put.
 */
export function companionStance(
  hero: Vec2,
  enemies: readonly Vec2[],
  from: Vec2,
  isFree: (p: Vec2) => boolean,
): Vec2 {
  const ahead = Math.atan2(
    enemies.reduce((sum, p) => sum + p.z - hero.z, 0),
    enemies.reduce((sum, p) => sum + p.x - hero.x, 0),
  );
  const away = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
  // From one side of the hero, around their back, to the other.
  const spots = Array.from({ length: 13 }, (_, step): Vec2 => {
    const angle = ahead + Math.PI / 2 + (step / 12) * Math.PI;
    return {
      x: hero.x + Math.cos(angle) * FOLLOW.distance,
      z: hero.z + Math.sin(angle) * FOLLOW.distance,
    };
  }).filter((p) => isFree(p) && enemies.every((enemy) => away(p, enemy) > 2 * ROOM));
  return (
    spots.reduce<Vec2 | null>(
      (best, p) => (best === null || away(p, from) < away(best, from) ? p : best),
      null,
    ) ?? from
  );
}
