import { describe, expect, it } from 'vitest';
import {
  ENCOUNTERS,
  QUESTS,
  createInitialGameState,
  enemyState,
  isPositionFree,
  type GameState,
} from '@tiny-realms/engine';
import {
  FIGHT_DISTANCE,
  FIRST_STRIKE_MARGIN,
  QUEST_GROUPS,
  exitOf,
  ROAMING_GROUPS,
  fightStances,
  groupBehaviour,
  groupNear,
  enemyPosition,
} from './enemies';
import { PATHS, worldPathDistance } from './paths';
import { WORLD_COLLISION_MAP, WORLD_VEGETATION, createWorldCollisionMap } from './worldMap';
import { WORLD_INTERACTABLES } from '../interactables';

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
  const START_MAP = WORLD_COLLISION_MAP;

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
    it('stands on free ground, off the paths and in view', () => {
      const { pines, broadleaf, deadTrees, birches, maples } = WORLD_VEGETATION;
      for (const { id } of members) {
        const p = enemyPosition(fresh, id, 0);
        if (!p) throw new Error(`${id} has no position`);
        expect(isPositionFree(p, 0.35, START_MAP), id).toBe(true);
        expect(worldPathDistance(p)).toBeGreaterThan(1);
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

    it('steps up to the hero in a fight, and has a way out', () => {
      const hero = { x: spot.x, z: spot.z + 1.7 };
      const free = (p: { x: number; z: number }) => isPositionFree(p, 0.3, START_MAP);
      expect(free(hero)).toBe(true);
      const stances = fightStances(fresh, encounterId, hero, 0, free);
      for (const { id } of members) {
        const at = stances[id] ?? hero;
        expect(Math.hypot(at.x - hero.x, at.z - hero.z)).toBeCloseTo(FIGHT_DISTANCE);
        expect(exitOf(id)).not.toBeNull();
      }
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
