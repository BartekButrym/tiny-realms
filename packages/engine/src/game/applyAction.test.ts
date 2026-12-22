import { describe, expect, it } from 'vitest';
import {
  createScriptedRng,
  createSeededRng,
  rngForRolls,
  type Rng,
  type ScriptedRoll,
} from '../rng/rng';
import { isEnemyStanding } from '../enemy/enemies';
import { questStatus } from '../quest/progress';
import { applyAction } from './applyAction';
import { LOST_AMULET_XP, QUEST_REWARD_COINS } from './config';
import type { Ability } from '../stats/stats';
import { createInitialGameState, isHeroFallen, isInCombat, playerCombatant } from './state';
import type { GameAction, GameEvent, GameState } from './types';

const ACCEPT = { type: 'accept_quest', questId: 'lost_amulet' } as const;
const PERSUADE = {
  type: 'attempt_approach',
  questId: 'lost_amulet',
  approachId: 'persuade_goblin',
} as const;
const STEAL = {
  type: 'attempt_approach',
  questId: 'lost_amulet',
  approachId: 'steal_amulet',
} as const;
const TURN_IN = { type: 'turn_in_quest', questId: 'lost_amulet' } as const;

const d20 = (value: number): ScriptedRoll => ({ sides: 20, value });
const d6 = (value: number): ScriptedRoll => ({ sides: 6, value });
const noRandomness = (): Rng => createScriptedRng([]);

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/** Applies the action to a deeply frozen state, so any mutation would throw. */
function act(state: GameState, action: GameAction, rng: Rng = noRandomness()) {
  return applyAction(deepFreeze(state), action, rng);
}

function eventTypes(events: readonly GameEvent[]): GameEvent['type'][] {
  return events.map((event) => event.type);
}

function expectRejected(state: GameState, action: GameAction, reason: string): void {
  const result = act(state, action);
  expect(result.state).toBe(state);
  expect(result.events).toEqual([{ type: 'action_rejected', action: action.type, reason }]);
}

const accepted = (): GameState => act(createInitialGameState(), ACCEPT).state;

function withState(patch: (state: GameState) => GameState): GameState {
  return patch(accepted());
}

const inCombat = (): GameState =>
  act(accepted(), { type: 'start_combat', encounterId: 'goblin' }).state;

describe('initial state', () => {
  it('matches the GDD sample hero and an untouched world', () => {
    const state = createInitialGameState();
    expect(state.player).toEqual({
      hp: { current: 20, max: 20 },
      stats: { strength: 2, dexterity: 2, charisma: 1, constitution: 2 },
      xp: 0,
      level: 1,
      unspentPoints: 0,
      inventory: [],
      coins: 0,
    });
    expect(state.enemies.goblin).toEqual({
      kind: 'goblin',
      encounterId: 'goblin',
      leavesWith: null,
      xp: 0,
      hp: { current: 9, max: 9 },
      items: ['ranger_amulet'],
      disposition: 'neutral',
    });
    expect(state.restPlace).toBe('camp');
    expect(state.quests.lost_amulet).toEqual({
      status: 'available',
      known: true,
      progress: { amulet: 0 },
      approach: null,
      closed: [],
    });
    expect(state.taken).toEqual([]);
    expect(state.flags).toEqual([]);
    expect(state.chest).toEqual({ opened: false });
    expect(isInCombat(state)).toBe(false);
    expect(isHeroFallen(state)).toBe(false);
  });
});

describe('accept_quest', () => {
  it('starts the quest once', () => {
    const result = act(createInitialGameState(), ACCEPT);
    expect(questStatus(result.state, 'lost_amulet')).toBe('active');
    expect(result.events).toEqual([
      { type: 'quest_status_changed', questId: 'lost_amulet', from: 'available', to: 'active' },
    ]);
    expectRejected(result.state, ACCEPT, 'quest_already_started');
  });
});

describe('open_chest', () => {
  it('gives coins once', () => {
    const result = act(createInitialGameState(), { type: 'open_chest' }, createScriptedRng([0, 0]));
    expect(result.state.chest.opened).toBe(true);
    expect(result.state.player.coins).toBe(2);
    expect(result.events).toEqual([
      { type: 'chest_opened', loot: { kind: 'coins', amount: 2 } },
      { type: 'coins_added', amount: 2 },
    ]);
    expectRejected(result.state, { type: 'open_chest' }, 'chest_already_opened');
  });

  it('puts an item into the inventory', () => {
    const result = act(
      createInitialGameState(),
      { type: 'open_chest' },
      createScriptedRng([0.99, 0.99]),
    );
    expect(result.state.player.inventory).toEqual([{ id: 'herbs', quantity: 3 }]);
  });

  it('stays closed when the item does not fit', () => {
    const full = withState((s) => ({
      ...s,
      player: { ...s.player, inventory: [{ id: 'health_potion', quantity: 5 }] },
    }));
    const result = act(full, { type: 'open_chest' }, createScriptedRng([0.5, 0]));
    expect(result.state).toBe(full);
    expect(result.events).toEqual([
      { type: 'action_rejected', action: 'open_chest', reason: 'inventory_full' },
    ]);
  });
});

describe('path 1: persuasion', () => {
  it('a successful Charisma check gets the amulet and the ranger takes it back', () => {
    // d20 11 + CHA 1 = 12 vs DC 12.
    const persuaded = act(accepted(), PERSUADE, rngForRolls([d20(11)]));
    expect(persuaded.events[0]).toMatchObject({
      type: 'ability_check',
      purpose: 'persuade_goblin',
      check: { ability: 'charisma', natural: 11, total: 12, target: 12, outcome: 'success' },
    });
    expect(eventTypes(persuaded.events)).toEqual([
      'ability_check',
      'enemy_disposition_changed',
      'item_added',
      'quest_status_changed',
    ]);
    expect(persuaded.state.enemies.goblin).toMatchObject({
      hp: { current: 9 },
      items: [],
      disposition: 'friendly',
    });
    expect(persuaded.state.player.inventory).toEqual([{ id: 'ranger_amulet', quantity: 1 }]);
    expect(questStatus(persuaded.state, 'lost_amulet')).toBe('ready_to_turn_in');

    const returned = act(persuaded.state, TURN_IN);
    expect(questStatus(returned.state, 'lost_amulet')).toBe('completed');
    expect(returned.state.player.inventory).toEqual([]);
    expect(returned.state.player.coins).toBe(QUEST_REWARD_COINS);
    expect(returned.events).toEqual([
      { type: 'item_removed', itemId: 'ranger_amulet', quantity: 1 },
      {
        type: 'quest_status_changed',
        questId: 'lost_amulet',
        from: 'ready_to_turn_in',
        to: 'completed',
      },
      { type: 'coins_added', amount: QUEST_REWARD_COINS },
      { type: 'xp_gained', amount: LOST_AMULET_XP },
      { type: 'level_up', level: 2, points: 1, hp: { current: 22, max: 22 } },
    ]);
    expect(returned.state.player).toMatchObject({ xp: 100, level: 2, unspentPoints: 1 });
    // The goblin survives: its death is not a quest condition.
    expect(isEnemyStanding(returned.state, 'goblin')).toBe(true);
    expectRejected(returned.state, TURN_IN, 'quest_already_completed');
  });

  it('a failed check makes the goblin hostile and deaf to further talk', () => {
    const failed = act(accepted(), PERSUADE, rngForRolls([d20(10)]));
    expect(failed.state.enemies.goblin?.disposition).toBe('hostile');
    expect(failed.state.enemies.goblin?.items).toEqual(['ranger_amulet']);
    expect(isInCombat(failed.state)).toBe(false);
    expectRejected(failed.state, PERSUADE, 'enemy_hostile');
  });

  it('a critical failure makes the goblin attack', () => {
    const backfired = act(accepted(), PERSUADE, rngForRolls([d20(1)]));
    expect(backfired.events).toContainEqual({
      type: 'combat_started',
      reason: 'persuasion_backfired',
      enemies: ['goblin'],
    });
    expect(isInCombat(backfired.state)).toBe(true);
  });

  it('a natural 20 succeeds even against a high DC', () => {
    const stats = { strength: 0, dexterity: 0, charisma: -5, constitution: 0 };
    const start = act(createInitialGameState(stats), ACCEPT).state;
    const result = act(start, PERSUADE, rngForRolls([d20(20)]));
    expect(result.state.enemies.goblin?.disposition).toBe('friendly');
  });
});

describe('path 2: stealing', () => {
  it('a successful Dexterity check takes the amulet unnoticed', () => {
    // d20 11 + DEX 2 = 13 vs DC 13.
    const stolen = act(accepted(), STEAL, rngForRolls([d20(11)]));
    expect(stolen.state.player.inventory).toEqual([{ id: 'ranger_amulet', quantity: 1 }]);
    expect(stolen.state.enemies.goblin).toMatchObject({ items: [], disposition: 'neutral' });
    expect(questStatus(stolen.state, 'lost_amulet')).toBe('ready_to_turn_in');
    expect(questStatus(act(stolen.state, TURN_IN).state, 'lost_amulet')).toBe('completed');
  });

  it('a failed check starts a fight', () => {
    const caught = act(accepted(), STEAL, rngForRolls([d20(10)]));
    expect(caught.events).toContainEqual({
      type: 'combat_started',
      reason: 'theft_noticed',
      enemies: ['goblin'],
    });
    expect(caught.state.enemies.goblin?.disposition).toBe('hostile');
    expect(caught.state.player.inventory).toEqual([]);
  });

  it('cannot steal what the goblin no longer has', () => {
    const stolen = act(accepted(), STEAL, rngForRolls([d20(15)])).state;
    expectRejected(stolen, STEAL, 'enemy_lacks_item');
    expectRejected(stolen, PERSUADE, 'enemy_lacks_item');
  });
});

describe('path 3: combat', () => {
  it('a victory kills the goblin and drops the amulet', () => {
    let state = inCombat();
    expect(state.combat).toEqual({
      encounterId: 'goblin',
      round: 1,
      turn: 'player',
      party: ['player'],
      enemies: ['goblin'],
    });
    expect(state.enemies.goblin?.disposition).toBe('hostile');

    // Round 1: hero hits for d6 4 + 2 = 6 (goblin 9 → 3); goblin misses (d20 2 + 3 = 5).
    let round = act(
      state,
      { type: 'attack', targetId: 'goblin' },
      rngForRolls([d20(14), d6(4), d20(2)]),
    );
    expect(eventTypes(round.events)).toEqual(['attack', 'attack']);
    expect(round.state.enemies.goblin?.hp.current).toBe(3);
    expect(round.state.player.hp.current).toBe(20);
    expect(round.state.combat).toMatchObject({ round: 2, turn: 'player' });
    state = round.state;

    // Round 2: hero hits for d6 1 + 2 = 3 → goblin at 0, no counterattack.
    round = act(state, { type: 'attack', targetId: 'goblin' }, rngForRolls([d20(10), d6(1)]));
    expect(eventTypes(round.events)).toEqual([
      'attack',
      'enemy_fallen',
      'combat_ended',
      'item_added',
      'quest_status_changed',
    ]);
    expect(round.events).toContainEqual({
      type: 'combat_ended',
      outcome: 'victory',
      enemies: ['goblin'],
      defeated: ['goblin'],
    });
    expect(round.state.combat).toBeNull();
    expect(round.state.enemies.goblin?.items).toEqual([]);
    expect(round.state.enemies.goblin?.hp.current).toBe(0);
    expect(questStatus(round.state, 'lost_amulet')).toBe('ready_to_turn_in');

    expectRejected(round.state, { type: 'start_combat', encounterId: 'goblin' }, 'enemy_defeated');
    expectRejected(round.state, PERSUADE, 'enemy_defeated');
    expect(questStatus(act(round.state, TURN_IN).state, 'lost_amulet')).toBe('completed');
  });

  it('a defeat leaves the hero down until they wake up', () => {
    const fight = inCombat();
    const dying = { ...fight, player: { ...fight.player, hp: { current: 3, max: 20 } } };
    // Hero misses; goblin hits for d6 3 → 0 HP.
    const result = act(
      dying,
      { type: 'attack', targetId: 'goblin' },
      rngForRolls([d20(4), d20(15), d6(3)]),
    );
    expect(result.events.slice(-2)).toEqual([
      { type: 'combat_ended', outcome: 'defeat', enemies: ['goblin'], defeated: [] },
      { type: 'player_defeated' },
    ]);
    expect(isHeroFallen(result.state)).toBe(true);
    expect(isInCombat(result.state)).toBe(false);
    expectRejected(result.state, ACCEPT, 'hero_fallen');
    expectRejected(result.state, { type: 'attack', targetId: 'goblin' }, 'hero_fallen');
  });

  it('fleeing ends the fight; the goblin keeps its wounds and grudge', () => {
    const wounded = act(
      inCombat(),
      { type: 'attack', targetId: 'goblin' },
      rngForRolls([d20(15), d6(2), d20(2)]),
    );
    // d20 8 + DEX 2 = 10 vs DC 10.
    const fled = act(wounded.state, { type: 'flee' }, rngForRolls([d20(8)]));
    expect(fled.events).toEqual([
      expect.objectContaining({ type: 'ability_check', purpose: 'flee' }),
      { type: 'combat_ended', outcome: 'fled', enemies: ['goblin'], defeated: [] },
    ]);
    expect(fled.state.combat).toBeNull();
    expect(fled.state.enemies.goblin).toMatchObject({
      hp: { current: 5, max: 9 },
      items: ['ranger_amulet'],
      disposition: 'hostile',
    });
    // The fight can be picked up again later.
    expect(isInCombat(act(fled.state, { type: 'start_combat', encounterId: 'goblin' }).state)).toBe(
      true,
    );
  });

  it('only attack and flee are allowed during a fight', () => {
    const state = inCombat();
    for (const action of [
      { type: 'open_chest' },
      PERSUADE,
      STEAL,
      { type: 'start_combat', encounterId: 'goblin' },
      TURN_IN,
      { type: 'use_item', itemId: 'health_potion' },
    ] as const) {
      expectRejected(state, action, 'in_combat');
    }
  });

  it('attack and flee need a fight', () => {
    expectRejected(accepted(), { type: 'attack', targetId: 'goblin' }, 'not_in_combat');
    expectRejected(accepted(), { type: 'flee' }, 'not_in_combat');
  });
});

describe('use_item', () => {
  const withPotion = (current: number): GameState =>
    withState((s) => ({
      ...s,
      player: {
        ...s.player,
        hp: { current, max: 20 },
        inventory: [{ id: 'health_potion', quantity: 2 }],
      },
    }));

  it('a health potion heals d6 + 2 and is consumed', () => {
    const result = act(
      withPotion(10),
      { type: 'use_item', itemId: 'health_potion' },
      rngForRolls([d6(4)]),
    );
    expect(result.state.player.hp.current).toBe(16);
    expect(result.state.player.inventory).toEqual([{ id: 'health_potion', quantity: 1 }]);
    expect(result.events).toEqual([
      { type: 'item_removed', itemId: 'health_potion', quantity: 1 },
      {
        type: 'healed',
        roll: { rolls: [4], modifier: 2, total: 6 },
        hp: { current: 16, max: 20 },
      },
    ]);
  });

  it('never heals above the maximum', () => {
    const result = act(
      withPotion(19),
      { type: 'use_item', itemId: 'health_potion' },
      rngForRolls([d6(6)]),
    );
    expect(result.state.player.hp.current).toBe(20);
  });

  it('rejects drinking at full health, missing items and items with no use', () => {
    expectRejected(withPotion(20), { type: 'use_item', itemId: 'health_potion' }, 'full_health');
    expectRejected(accepted(), { type: 'use_item', itemId: 'health_potion' }, 'missing_item');
    const herbs = withState((s) => ({
      ...s,
      player: { ...s.player, inventory: [{ id: 'herbs', quantity: 1 }] },
    }));
    expectRejected(herbs, { type: 'use_item', itemId: 'herbs' }, 'item_not_usable');
  });
});

describe('turn_in_quest', () => {
  it('requires a started quest and the amulet', () => {
    expectRejected(createInitialGameState(), TURN_IN, 'quest_not_started');
    expectRejected(accepted(), TURN_IN, 'quest_not_finished');
  });

  it('works when the amulet was found before meeting the ranger', () => {
    const early = act(createInitialGameState(), STEAL, rngForRolls([d20(18)]));
    expect(questStatus(early.state, 'lost_amulet')).toBe('available');
    expect(early.events.some((event) => event.type === 'quest_status_changed')).toBe(false);

    const accept = act(early.state, ACCEPT);
    expect(questStatus(accept.state, 'lost_amulet')).toBe('ready_to_turn_in');
    expect(questStatus(act(accept.state, TURN_IN).state, 'lost_amulet')).toBe('completed');
  });
});

describe('determinism', () => {
  const script: GameAction[] = [
    { type: 'open_chest' },
    ACCEPT,
    { type: 'start_combat', encounterId: 'goblin' },
    ...Array.from({ length: 12 }, (): GameAction => ({ type: 'attack', targetId: 'goblin' })),
    TURN_IN,
  ];

  function play(seed: number) {
    const rng = createSeededRng(seed);
    let state = createInitialGameState();
    const events: GameEvent[] = [];
    for (const action of script) {
      const result = applyAction(state, action, rng);
      state = result.state;
      events.push(...result.events);
    }
    return { state, events };
  }

  it('gives identical results for the same seed', () => {
    expect(play(7)).toEqual(play(7));
  });

  it('rejected actions consume no randomness', () => {
    // An exhausted scripted RNG would throw if a rejected action tried to roll.
    const opened = act(createInitialGameState(), { type: 'open_chest' }, createScriptedRng([0, 0]));
    expect(() => act(opened.state, { type: 'open_chest' }, noRandomness())).not.toThrow();
  });

  it('the hero wins most duels with the goblin, but not all', () => {
    const rng = createSeededRng(2026);
    let wins = 0;
    const fights = 2_000;
    for (let i = 0; i < fights; i += 1) {
      let state = applyAction(
        createInitialGameState(),
        { type: 'start_combat', encounterId: 'goblin' },
        rng,
      ).state;
      while (isInCombat(state))
        state = applyAction(state, { type: 'attack', targetId: 'goblin' }, rng).state;
      if (!isHeroFallen(state)) wins += 1;
    }
    expect(wins / fights).toBeGreaterThan(0.8);
    expect(wins / fights).toBeLessThan(1);
  });
});

describe('spending an ability point', () => {
  const spend = (ability: Ability) => ({ type: 'spend_ability_point', ability }) as const;
  /** The hero after the amulet quest, with one point; the goblin is alive. */
  const rewarded = (): GameState => {
    const persuaded = act(accepted(), PERSUADE, rngForRolls([d20(11)])).state;
    return act(persuaded, TURN_IN).state;
  };
  const withPlayer = (state: GameState, patch: Partial<GameState['player']>): GameState => ({
    ...state,
    player: { ...state.player, ...patch },
  });

  it('raises the ability for good, once per point', () => {
    const { state, events } = act(rewarded(), spend('strength'));
    expect(events).toEqual([
      { type: 'ability_increased', ability: 'strength', value: 3, hp: { current: 22, max: 22 } },
    ]);
    expect(state.player.stats).toEqual({
      strength: 3,
      dexterity: 2,
      charisma: 1,
      constitution: 2,
    });
    expectRejected(state, spend('strength'), 'no_ability_points');
  });

  it('counts in the next roll', () => {
    const attackRoll = (from: GameState, rolls: readonly ScriptedRoll[]) => {
      const fighting = act(from, { type: 'start_combat', encounterId: 'goblin' }).state;
      const { events } = act(fighting, { type: 'attack', targetId: 'goblin' }, rngForRolls(rolls));
      const event = events[0];
      if (event?.type !== 'attack') throw new Error('no attack');
      return event.attack;
    };
    // The same d20 of 9 against AC 12: a miss with Strength +2, a hit with +3.
    const weak = attackRoll(rewarded(), [d20(9), d20(2)]);
    expect(weak).toMatchObject({ roll: { total: 11 }, outcome: 'miss' });
    const strong = attackRoll(act(rewarded(), spend('strength')).state, [d20(9), d6(3), d20(2)]);
    expect(strong).toMatchObject({ roll: { total: 12 }, outcome: 'hit', damage: { total: 6 } });

    const agile = act(rewarded(), spend('dexterity')).state;
    const fighting = act(agile, { type: 'start_combat', encounterId: 'goblin' }).state;
    const flight = act(fighting, { type: 'flee' }, rngForRolls([d20(7)]));
    expect(flight.events[0]).toMatchObject({ check: { total: 10, outcome: 'success' } });
    expect(playerCombatant(agile).armorClass).toBe(13);
  });

  it('on Constitution raises max and current HP by 2', () => {
    const wounded = withPlayer(rewarded(), { hp: { current: 5, max: 22 } });
    const { state, events } = act(wounded, spend('constitution'));
    expect(state.player.hp).toEqual({ current: 7, max: 24 });
    expect(events).toMatchObject([{ type: 'ability_increased', value: 3, hp: { max: 24 } }]);
  });

  it('is refused without a point, at the cap, in a fight and after a defeat', () => {
    expectRejected(accepted(), spend('charisma'), 'no_ability_points');
    const ready = rewarded();
    const atCap = withPlayer(ready, { stats: { ...ready.player.stats, strength: 5 } });
    expectRejected(atCap, spend('strength'), 'ability_at_cap');
    const almost = withPlayer(ready, { stats: { ...ready.player.stats, strength: 4 } });
    expect(act(almost, spend('strength')).state.player.stats.strength).toBe(5);
    expectRejected(
      act(ready, { type: 'start_combat', encounterId: 'goblin' }).state,
      spend('strength'),
      'in_combat',
    );
    const fallen = withPlayer(ready, { hp: { current: 0, max: 22 } });
    expectRejected(fallen, spend('strength'), 'hero_fallen');
  });
});
