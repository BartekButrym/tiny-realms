import { describe, expect, it } from 'vitest';
import {
  ENCOUNTERS,
  MINE_OPEN,
  QUESTS,
  createInitialGameState,
  enemyState,
  isPositionFree,
  type GameState,
  type Vec2,
} from '@tiny-realms/engine';
import {
  FIGHT_DISTANCE,
  FIRST_STRIKE_MARGIN,
  QUEST_GROUPS,
  companionStance,
  exitOf,
  ROAMING_GROUPS,
  fightStances,
  groupBehaviour,
  groupNear,
  enemyPosition,
} from './enemies';
import { PATHS, worldPathDistance } from './paths';
import {
  WORLD_VEGETATION,
  collisionMapFor,
  createWorldCollisionMap,
  fightCollisionMap,
} from './worldMap';
import { isBehindGuards } from './gloomfen';
import { WORLD_INTERACTABLES, getInteractable, type InteractableId } from '../interactables';

const fresh = createInitialGameState();
const open = createWorldCollisionMap('open');
const isFree = (p: { x: number; z: number }) => isPositionFree(p, 0.35, open);
/** Long enough for every group to go there and back. */
const CLOCK = Array.from({ length: 160 }, (_, i) => i * 0.25);

const withFallen = (state: GameState, ...ids: string[]): GameState => ({
  ...state,
  enemies: {
    ...state.enemies,
    ...Object.fromEntries(
      ids.map((id) => {
        const enemy = enemyState(state, id);
        return [id, { ...enemy, hp: { ...enemy.hp, current: 0 } }];
      }),
    ),
  },
});

describe('ROAMING_GROUPS', () => {
  it('places every free-roaming enemy of the engine once', () => {
    const roaming = Object.values(ENCOUNTERS).filter(({ enemies }) => enemies[0].xp > 0);
    const ids = (list: readonly { readonly id: string }[]) => list.map(({ id }) => id);
    expect(ROAMING_GROUPS.map((group) => [group.encounterId, ids(group.members)])).toEqual(
      roaming.map(({ id, enemies }) => [id, ids(enemies)]),
    );
  });

  describe.each(ROAMING_GROUPS)('$encounterId', (group) => {
    const positions = CLOCK.flatMap((clock) =>
      group.members.map(({ id }) => {
        const p = enemyPosition(fresh, id, clock);
        if (!p) throw new Error(`${id} has no position`);
        return p;
      }),
    );
    const { noticeRange } = groupBehaviour(fresh, group);

    it('walks on free ground', () => {
      const blocked = positions.filter((p) => !isFree(p));
      expect(blocked).toEqual([]);
    });

    it('leaves the paths alone', () => {
      for (const p of positions) expect(worldPathDistance(p)).toBeGreaterThan(noticeRange);
      for (const path of Object.values(PATHS)) {
        for (const p of path) expect(groupNear(fresh, p, 0)?.noticed ?? false).toBe(false);
      }
    });

    it('keeps away from everybody the hero can talk to', () => {
      const reach = noticeRange + FIRST_STRIKE_MARGIN;
      for (const object of WORLD_INTERACTABLES) {
        for (const p of positions) {
          const distance = Math.hypot(p.x - object.position.x, p.z - object.position.z);
          expect(distance).toBeGreaterThan(reach + object.interactionRange);
        }
      }
    });
  });
});

describe('QUEST_GROUPS', () => {
  it('places the enemies of every quest fight but the goblin', () => {
    const ofQuests = Object.values(QUESTS).flatMap(({ approaches }) =>
      approaches.flatMap((way) => (way.type === 'combat' ? [way.encounterId] : [])),
    );
    expect(QUEST_GROUPS.map(({ encounterId }) => encounterId)).toEqual(
      ofQuests.filter((id) => id !== 'goblin'),
    );
    for (const { encounterId, members } of QUEST_GROUPS) {
      expect(members.map(({ id }) => id)).toEqual(
        ENCOUNTERS[encounterId]?.enemies.map(({ id }) => id),
      );
    }
  });

  describe.each(QUEST_GROUPS)('$encounterId', ({ encounterId, members, spot }) => {
    it('stands on free ground and in view', () => {
      const { pines, broadleaf, deadTrees, birches, maples } = WORLD_VEGETATION;
      for (const { id } of members) {
        const p = enemyPosition(fresh, id, 0);
        if (!p) throw new Error(`${id} has no position`);
        const inFight = fightCollisionMap(fresh, 'broken', encounterId);
        expect(isPositionFree(p, 0.3, inFight), id).toBe(true);
        // The mushrooms are there to be in the way.
        if (encounterId !== 'island_mushrooms') expect(worldPathDistance(p)).toBeGreaterThan(1);
        for (const tree of [pines, broadleaf, deadTrees, birches, maples].flat()) {
          // The camera looks from +X/+Z.
          const towardsCamera = (tree.x - p.x + tree.z - p.z) * Math.SQRT1_2;
          const aside = Math.abs((tree.x - p.x - (tree.z - p.z)) * Math.SQRT1_2);
          expect(towardsCamera > 0 && towardsCamera < 4 && aside < 0.7, id).toBe(false);
        }
      }
    });

    it('never notices the hero by itself', () => {
      expect(groupNear(fresh, spot, 0)).toBeNull();
    });

    it('fights within reach, apart and on free ground, wherever the hero comes from', () => {
      const map = collisionMapFor(fresh, 'broken');
      const inFight = fightCollisionMap(fresh, 'broken', encounterId);
      const { interactionRange } = getInteractable(encounterId as InteractableId);
      let heroes = 0;
      for (let dx = -interactionRange; dx <= interactionRange; dx += 0.25) {
        for (let dz = -interactionRange; dz <= interactionRange; dz += 0.25) {
          const hero = { x: spot.x + dx, z: spot.z + dz };
          if (Math.hypot(dx, dz) > interactionRange || !isPositionFree(hero, 0.3, map)) continue;
          if (isBehindGuards(hero)) continue;
          heroes += 1;
          const stances = fightStances(fresh, encounterId, hero, 0, (p) =>
            isPositionFree(p, 0.3, inFight),
          );
          const spots = members.map(({ id }) => stances[id] ?? hero);
          for (const at of spots) {
            const away = Math.hypot(at.x - hero.x, at.z - hero.z);
            expect(away, JSON.stringify({ hero, spots })).toBeGreaterThanOrEqual(1.1);
            expect(away, JSON.stringify({ hero, spots })).toBeLessThanOrEqual(2.2);
            expect(isPositionFree(at, 0.29, inFight)).toBe(true);
          }
          const [a, b] = spots;
          if (a && b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.85);
        }
      }
      expect(heroes).toBeGreaterThan(5);
      for (const { id } of members) expect(exitOf(id)).not.toBeNull();
    });
  });
});

describe('groupNear', () => {
  const crab = enemyPosition(fresh, 'lake_crab_1', 0) ?? { x: 0, z: 0 };
  const away = (distance: number) => ({ x: crab.x - distance, z: crab.z });

  it('tells a first strike from being noticed', () => {
    expect(groupNear(fresh, away(9), 0)).toBeNull();
    expect(groupNear(fresh, away(3.2), 0)).toEqual({ encounterId: 'lake_crabs', noticed: false });
    expect(groupNear(fresh, away(2), 0)).toEqual({ encounterId: 'lake_crabs', noticed: true });
  });

  it('forgets the monsters of the mine once the finale has made them leave', () => {
    const chamber = { x: -31.5, z: -42.75 };
    expect(groupNear(fresh, chamber, 0)?.encounterId).toBe('mine_skulls');
    expect(groupNear({ ...fresh, flags: [MINE_OPEN] }, chamber, 0)).toBeNull();
  });

  it('forgets a group once all of it is down', () => {
    const one = withFallen(fresh, 'lake_crab_1');
    expect(groupNear(one, away(1.2), 0)?.encounterId).toBe('lake_crabs');
    expect(groupNear(withFallen(one, 'lake_crab_2'), away(1.2), 0)).toBeNull();
  });
});

describe('fightStances', () => {
  const bats = ['fen_bat_1', 'fen_bat_2', 'fen_bat_3'];
  const hero = { x: -46.8, z: 22 };

  it('gathers the enemies around the hero, on their side and apart', () => {
    const stances = fightStances(fresh, 'fen_bats', hero, 0, () => true);
    expect(Object.keys(stances).sort()).toEqual(bats);
    const spots = Object.values(stances);
    for (const p of spots) {
      expect(Math.hypot(p.x - hero.x, p.z - hero.z)).toBeCloseTo(FIGHT_DISTANCE);
      expect(p.z).toBeGreaterThan(hero.z);
    }
    for (const [i, a] of spots.entries()) {
      for (const b of spots.slice(i + 1))
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.9);
    }
  });

  it('takes free ground only, or stays where it is', () => {
    const left = fightStances(fresh, 'fen_bats', hero, 0, (p) => p.x < hero.x);
    for (const p of Object.values(left)) expect(p.x).toBeLessThan(hero.x);
    const none = fightStances(fresh, 'fen_bats', hero, 0, () => false);
    for (const id of bats) expect(none[id]).toEqual(enemyPosition(fresh, id, 0));
  });

  it('is only for those who are standing, and not for the goblin', () => {
    const state = withFallen(fresh, 'fen_bat_2');
    const stances = fightStances(state, 'fen_bats', hero, 0, () => true);
    expect(Object.keys(stances).sort()).toEqual(['fen_bat_1', 'fen_bat_3']);
    expect(fightStances(fresh, 'goblin', hero, 0, () => true)).toEqual({});
  });
});

describe('companionStance', () => {
  const hero = { x: 0, z: 0 };
  const enemies = [
    { x: 1.2, z: 0.8 },
    { x: 1.4, z: -0.4 },
  ];
  const everywhere = () => true;
  const apart = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

  it('is beside the hero, never among the enemies or in front of the hero', () => {
    for (const from of [
      { x: -1, z: 0 },
      { x: 0, z: 1.2 },
      { x: 1.3, z: 0.2 },
      { x: 0, z: -9 },
    ]) {
      const spot = companionStance(hero, enemies, from, everywhere);
      expect(apart(spot, hero)).toBeGreaterThan(0.9);
      expect(apart(spot, hero)).toBeLessThan(1.6);
      for (const enemy of enemies) expect(apart(spot, enemy)).toBeGreaterThan(0.9);
      expect(spot.x).toBeLessThan(0.5);
    }
  });

  it('is on her own side of the hero', () => {
    expect(companionStance(hero, enemies, { x: -0.2, z: 1.2 }, everywhere).z).toBeGreaterThan(0);
    expect(companionStance(hero, enemies, { x: -0.2, z: -1.2 }, everywhere).z).toBeLessThan(0);
  });

  it('takes free ground only, or leaves her where she is', () => {
    const from = { x: -1, z: 0.5 };
    expect(companionStance(hero, enemies, from, (p) => p.z < 0).z).toBeLessThan(0);
    expect(companionStance(hero, enemies, from, () => false)).toEqual(from);
  });
});
