import {
  ENEMY_PROFILES,
  enemyState,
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
import type { PlaceId } from './places';

/**
 * Where the free-roaming enemies are (docs/EXPANSION.md, section 10). Who they are and how they
 * fight is in the engine (`ENCOUNTERS`). Each group stands or walks to and fro on a short route off
 * the paths, so whoever keeps to them can pass; tests check that and that the ground is free.
 */
export type RoamingGroup = {
  readonly encounterId: EncounterId;
  /** The place whose models these are loaded with. */
  readonly place: PlaceId;
  readonly route: PatrolRoute;
  /** Each enemy with its place in the group. */
  readonly members: readonly { readonly id: EnemyId; readonly offset: Vec2 }[];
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

/** Where a free-roaming enemy is after `clock` seconds of play, or null for any other enemy. */
export function roamingPosition(state: GameState, id: EnemyId, clock: number): Vec2 | null {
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
      if (!isEnemyStanding(state, id)) continue;
      const at = roamingPosition(state, id, clock);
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
const FULL_TURN = Math.PI * 2;

export type Stances = Readonly<Record<EnemyId, Vec2>>;

/**
 * Where the free-roaming enemies of an encounter step up to when a fight begins: side by side on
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
    const position = roamingPosition(state, id, clock);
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

  const taken: Vec2[] = [];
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
    const apart = (p: Vec2) => taken.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > 0.9);
    const spot = spots.find((p) => isFree(p) && apart(p)) ?? position;
    taken.push(spot);
    stances[id] = spot;
  });
  return stances;
}
