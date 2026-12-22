import { describe, expect, it } from 'vitest';
import { ENCOUNTERS, MAX_ENEMIES_IN_ENCOUNTER } from '../enemy/definitions';
import { enemyState, hasEnemyLeft, isEnemyStanding, standingEnemies } from '../enemy/enemies';
import { QUESTS } from '../quest/definitions';
import { gainXp } from '../progression/progression';
import { rngForRolls, type ScriptedRoll } from '../rng/rng';
import { applyAction } from './applyAction';
import { actionRejection } from './availability';
import { ENEMY_PROFILES, LEVEL_XP, ROAMING_ENEMY_XP } from './config';
import { createInitialGameState, isHeroFallen, isInCombat } from './state';
import type { GameAction, GameState } from './types';

const d20 = (value: number): ScriptedRoll => ({ sides: 20, value });
const d6 = (value: number): ScriptedRoll => ({ sides: 6, value });
/** A critical hit for 14, which is enough for any crab or bat. */
const KILL = [d20(20), d6(6), d6(6)];
const MISS = d20(2);
const ESCAPE = d20(19);

const act = (state: GameState, action: GameAction, rolls: readonly ScriptedRoll[] = []) =>
  applyAction(state, action, rngForRolls(rolls));
const attack = (targetId: string): GameAction => ({ type: 'attack', targetId });
const start = (encounterId: string): GameAction => ({ type: 'start_combat', encounterId });
const fresh = createInitialGameState();
const crabs = act(fresh, start('lake_crabs')).state;
const withPlayer = (state: GameState, patch: Partial<GameState['player']>): GameState => ({
  ...state,
  player: { ...state.player, ...patch },
});
const hpOf = (state: GameState, id: string) => enemyState(state, id).hp.current;

describe('a fight with several enemies', () => {
  it('starts with all of them, by the hero or by an ambush', () => {
    expect(crabs.combat).toEqual({
      encounterId: 'lake_crabs',
      round: 1,
      turn: 'player',
      party: ['player'],
      enemies: ['lake_crab_1', 'lake_crab_2'],
    });
    const ambush = act(fresh, { type: 'start_combat', encounterId: 'fen_bats', ambush: true });
    expect(ambush.events).toEqual([
      {
        type: 'combat_started',
        reason: 'ambush',
        enemies: ['fen_bat_1', 'fen_bat_2', 'fen_bat_3'],
      },
    ]);
  });

  it('hits only the picked target', () => {
    const { state } = act(crabs, attack('lake_crab_2'), [d20(15), d6(1), MISS, MISS]);
    expect(hpOf(state, 'lake_crab_1')).toBe(7);
    expect(hpOf(state, 'lake_crab_2')).toBe(4);
    expect(state.combat).toMatchObject({ round: 2, turn: 'player' });
  });

  it('refuses a target that is not there or is down already', () => {
    expect(actionRejection(crabs, attack('goblin'))).toBe('invalid_target');
    expect(actionRejection(crabs, attack('nobody'))).toBe('invalid_target');
    const { state } = act(crabs, attack('lake_crab_1'), [...KILL, MISS]);
    expect(actionRejection(state, attack('lake_crab_1'))).toBe('invalid_target');
    expect(actionRejection(state, attack('lake_crab_2'))).toBeNull();
  });

  it('is won, with the XP of all, only when the last one is down', () => {
    const one = act(crabs, attack('lake_crab_1'), [...KILL, MISS]);
    expect(one.events.map((event) => event.type)).toEqual(['attack', 'enemy_fallen', 'attack']);
    expect(isInCombat(one.state)).toBe(true);
    expect(one.state.player.xp).toBe(0);

    const both = act(one.state, attack('lake_crab_2'), KILL);
    expect(both.events.slice(1)).toEqual([
      { type: 'enemy_fallen', enemyId: 'lake_crab_2' },
      {
        type: 'combat_ended',
        outcome: 'victory',
        enemies: ['lake_crab_1', 'lake_crab_2'],
        defeated: ['lake_crab_1', 'lake_crab_2'],
      },
      { type: 'xp_gained', amount: 2 * ROAMING_ENEMY_XP },
    ]);
    expect(both.state.combat).toBeNull();
    expect(actionRejection(both.state, start('lake_crabs'))).toBe('enemy_defeated');
  });

  it('gives XP after an escape for those beaten by then, and never again', () => {
    const one = act(crabs, attack('lake_crab_1'), [...KILL, MISS]).state;
    const fled = act(one, { type: 'flee' }, [ESCAPE]);
    expect(fled.events).toContainEqual({ type: 'xp_gained', amount: ROAMING_ENEMY_XP });
    expect(standingEnemies(fled.state, 'lake_crabs')).toEqual(['lake_crab_2']);

    const again = act(fled.state, start('lake_crabs')).state;
    expect(again.combat?.enemies).toEqual(['lake_crab_2']);
    const won = act(again, attack('lake_crab_2'), KILL).state;
    expect(won.player.xp).toBe(2 * ROAMING_ENEMY_XP);
  });

  it('keeps the wounds after an escape; a failed one lets every enemy strike', () => {
    const hurt = act(crabs, attack('lake_crab_1'), [d20(15), d6(1), MISS, MISS]).state;
    const failed = act(hurt, { type: 'flee' }, [d20(3), d20(15), d6(2), d20(15), d6(3)]);
    expect(failed.state.player.hp.current).toBe(15);
    const fled = act(failed.state, { type: 'flee' }, [ESCAPE]).state;
    expect(fled.combat).toBeNull();
    expect(hpOf(fled, 'lake_crab_1')).toBe(4);
  });
});

describe('defeat and waking up', () => {
  /** One crab is down when the other one drops the hero. */
  const lost = act(
    withPlayer(act(crabs, attack('lake_crab_1'), [...KILL, MISS]).state, {
      hp: { current: 2, max: 20 },
      coins: 14,
      inventory: [{ id: 'herbs', quantity: 2 }],
    }),
    attack('lake_crab_2'),
    [MISS, d20(15), d6(4)],
  );

  it('gives nothing for a lost fight', () => {
    expect(isHeroFallen(lost.state)).toBe(true);
    expect(lost.events.slice(-2)).toEqual([
      {
        type: 'combat_ended',
        outcome: 'defeat',
        enemies: ['lake_crab_1', 'lake_crab_2'],
        defeated: [],
      },
      { type: 'player_defeated' },
    ]);
    expect(lost.state.player.xp).toBe(0);
  });

  it('wakes the hero with half of the HP, 20% fewer coins and unhurt enemies', () => {
    const { state, events } = act(lost.state, { type: 'wake_up' });
    expect(events).toEqual([
      { type: 'coins_removed', amount: 2 },
      { type: 'woke_up', place: 'camp', hp: { current: 10, max: 20 } },
    ]);
    expect(state.player).toMatchObject({
      coins: 12,
      hp: { current: 10, max: 20 },
      inventory: [{ id: 'herbs', quantity: 2 }],
    });
    expect(state.combat).toBeNull();
    expect(standingEnemies(state, 'lake_crabs')).toEqual(['lake_crab_1', 'lake_crab_2']);
    expect(hpOf(state, 'lake_crab_2')).toBe(7);
  });

  it('gives the XP of an enemy once, whatever happened before', () => {
    let { state } = act(lost.state, { type: 'wake_up' });
    state = act(state, start('lake_crabs')).state;
    state = act(state, attack('lake_crab_1'), [...KILL, MISS]).state;
    state = act(state, attack('lake_crab_2'), KILL).state;
    expect(state.player.xp).toBe(2 * ROAMING_ENEMY_XP);
  });

  it('leaves an enemy beaten in an earlier fight where it is', () => {
    const one = act(crabs, attack('lake_crab_1'), [...KILL, MISS]).state;
    const fled = act(one, { type: 'flee' }, [ESCAPE]).state;
    const again = act(withPlayer(fled, { hp: { current: 1, max: 20 } }), start('lake_crabs'));
    const fallen = act(again.state, attack('lake_crab_2'), [MISS, d20(15), d6(1)]).state;
    const awake = act(fallen, { type: 'wake_up' }).state;
    expect(standingEnemies(awake, 'lake_crabs')).toEqual(['lake_crab_2']);
    expect(awake.player.xp).toBe(ROAMING_ENEMY_XP);
  });

  it('rounds the HP up and the lost coins down', () => {
    const odd = withPlayer(lost.state, { hp: { current: 0, max: 21 }, coins: 4 });
    const { state, events } = act(odd, { type: 'wake_up' });
    expect(state.player).toMatchObject({ hp: { current: 11 }, coins: 4 });
    expect(events.map((event) => event.type)).toEqual(['woke_up']);
  });

  it('gives the goblin its HP back, but not its temper', () => {
    const fight = act(fresh, start('goblin')).state;
    const hurt = act(fight, attack('goblin'), [d20(15), d6(2), MISS]).state;
    const dying = withPlayer(hurt, { hp: { current: 1, max: 20 } });
    const fallen = act(dying, attack('goblin'), [MISS, d20(15), d6(4)]).state;
    const awake = act(fallen, { type: 'wake_up' }).state;
    expect(awake.enemies.goblin).toMatchObject({
      hp: { current: 9 },
      disposition: 'hostile',
      items: ['ranger_amulet'],
    });
  });
});

describe('enemies that leave', () => {
  const lure: GameAction = {
    type: 'attempt_approach',
    questId: 'crab_trouble',
    approachId: 'lure_crabs',
  };

  it('are not there to be fought any more, and give nothing', () => {
    const { state } = act(fresh, lure, [d20(10)]);
    expect(standingEnemies(state, 'pier_crabs')).toEqual([]);
    expect(hasEnemyLeft(state, 'pier_crab_1')).toBe(true);
    expect(hpOf(state, 'pier_crab_1')).toBe(7);
    expect(state.player.xp).toBe(0);
    expect(actionRejection(state, start('pier_crabs'))).toBe('enemy_defeated');
    // The other crabs of the lake do not care.
    expect(standingEnemies(state, 'lake_crabs')).toHaveLength(2);
  });

  it('stay and fight when the lure fails, which cannot be tried again', () => {
    const { state, events } = act(fresh, lure, [d20(9)]);
    expect(state.combat?.enemies).toEqual(['pier_crab_1', 'pier_crab_2']);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'combat_started', reason: 'lure_failed' }),
    );
    const fled = act(state, { type: 'flee' }, [ESCAPE]).state;
    expect(actionRejection(fled, lure)).toBe('approach_closed');
    expect(actionRejection(fled, start('pier_crabs'))).toBeNull();
  });
});

describe('rest', () => {
  const rest = (place: 'camp' | 'inn'): GameAction => ({ type: 'rest', place });
  const tired = withPlayer(fresh, { hp: { current: 3, max: 20 }, coins: 7 });

  it('at the campfire is free and restores all HP', () => {
    const { state, events } = act(tired, rest('camp'));
    expect(events).toEqual([{ type: 'rested', place: 'camp', hp: { current: 20, max: 20 } }]);
    expect(state.player).toMatchObject({ hp: { current: 20 }, coins: 7 });
  });

  it('at the inn costs 5 coins and moves the place to wake up at', () => {
    const { state, events } = act(tired, rest('inn'));
    expect(events[0]).toEqual({ type: 'coins_removed', amount: 5 });
    expect(state.player).toMatchObject({ hp: { current: 20 }, coins: 2 });
    expect(state.restPlace).toBe('inn');
    expect(actionRejection(state, rest('inn'))).toBe('not_enough_coins');
    const fallen = withPlayer(state, { hp: { current: 0, max: 20 } });
    expect(act(fallen, { type: 'wake_up' }).events).toContainEqual(
      expect.objectContaining({ type: 'woke_up', place: 'inn' }),
    );
    expect(act(state, rest('camp')).state.restPlace).toBe('camp');
  });

  it('is refused in a fight', () => {
    expect(actionRejection(crabs, rest('camp'))).toBe('in_combat');
  });
});

describe('ENCOUNTERS', () => {
  const all = Object.values(ENCOUNTERS);
  const enemies = all.flatMap((encounter) => encounter.enemies);

  it('has 1 to 3 enemies each, with ids of their own', () => {
    for (const [id, encounter] of Object.entries(ENCOUNTERS)) {
      expect(encounter.id).toBe(id);
      expect(encounter.enemies.length).toBeLessThanOrEqual(MAX_ENEMIES_IN_ENCOUNTER);
    }
    expect(new Set(enemies.map(({ id }) => id)).size).toBe(enemies.length);
    expect(isEnemyStanding(fresh, 'goblin')).toBe(true);
  });

  it('gives XP only for free-roaming enemies, who are hostile', () => {
    const ofQuests = new Set(
      Object.values(QUESTS).flatMap(({ approaches }) =>
        approaches.flatMap((way) => (way.type === 'combat' ? [way.encounterId] : [])),
      ),
    );
    for (const { id, enemies: members } of all) {
      for (const { kind, xp, disposition } of members) {
        expect(xp, id).toBe(ofQuests.has(id) ? 0 : ROAMING_ENEMY_XP);
        if (ofQuests.has(id)) continue;
        expect(ENEMY_PROFILES[kind].behaviour.type).toBe('aggressive');
        expect(disposition).toBe('hostile');
      }
    }
  });

  it('has enough of them for level 5 before the finale', () => {
    const roaming = enemies.reduce((sum, { xp }) => sum + xp, 0);
    expect(enemies.filter(({ xp }) => xp > 0).length).toBeGreaterThanOrEqual(10);
    // The quests before the finale give 550 XP (docs/EXPANSION.md, section 9).
    expect(gainXp(fresh.player, 550 + roaming).level).toBe(LEVEL_XP.length);
  });
});
