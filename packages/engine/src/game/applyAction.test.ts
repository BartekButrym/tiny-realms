import { describe, expect, it } from 'vitest';
import {
  createScriptedRng,
  createSeededRng,
  rngForRolls,
  type Rng,
  type ScriptedRoll,
} from '../rng/rng';
import { applyAction } from './applyAction';
import { QUEST_REWARD_COINS } from './config';
import { createInitialGameState, isGameOver, isInCombat } from './state';
import type { GameAction, GameEvent, GameState } from './types';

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

const accepted = (): GameState => act(createInitialGameState(), { type: 'accept_quest' }).state;

function withState(patch: (state: GameState) => GameState): GameState {
  return patch(accepted());
}

const inCombat = (): GameState => act(accepted(), { type: 'start_combat' }).state;

describe('initial state', () => {
  it('matches the GDD sample hero and an untouched world', () => {
    const state = createInitialGameState();
    expect(state.player).toEqual({
      hp: { current: 20, max: 20 },
      stats: { strength: 2, dexterity: 2, charisma: 1, constitution: 2 },
      inventory: [],
      coins: 0,
    });
    expect(state.goblin).toEqual({
      hp: { current: 9, max: 9 },
      alive: true,
      hasAmulet: true,
      disposition: 'neutral',
    });
    expect(state.quest).toEqual({ id: 'lost_amulet', status: 'not_started' });
    expect(state.chest).toEqual({ opened: false });
    expect(isInCombat(state)).toBe(false);
    expect(isGameOver(state)).toBe(false);
  });
});

describe('accept_quest', () => {
  it('starts the quest once', () => {
    const result = act(createInitialGameState(), { type: 'accept_quest' });
    expect(result.state.quest.status).toBe('active');
    expect(result.events).toEqual([
      { type: 'quest_status_changed', from: 'not_started', to: 'active' },
    ]);
    expectRejected(result.state, { type: 'accept_quest' }, 'quest_already_started');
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
    const persuaded = act(accepted(), { type: 'persuade_goblin' }, rngForRolls([d20(11)]));
    expect(persuaded.events[0]).toMatchObject({
      type: 'ability_check',
      purpose: 'persuade_goblin',
      check: { ability: 'charisma', natural: 11, total: 12, target: 12, outcome: 'success' },
    });
    expect(eventTypes(persuaded.events)).toEqual([
      'ability_check',
      'goblin_disposition_changed',
      'item_added',
      'quest_status_changed',
    ]);
    expect(persuaded.state.goblin).toMatchObject({
      alive: true,
      hasAmulet: false,
      disposition: 'friendly',
    });
    expect(persuaded.state.player.inventory).toEqual([{ id: 'ranger_amulet', quantity: 1 }]);
    expect(persuaded.state.quest.status).toBe('amulet_found');

    const returned = act(persuaded.state, { type: 'return_amulet' });
    expect(returned.state.quest.status).toBe('completed');
    expect(returned.state.player.inventory).toEqual([]);
    expect(returned.state.player.coins).toBe(QUEST_REWARD_COINS);
    expect(returned.events).toEqual([
      { type: 'item_removed', itemId: 'ranger_amulet', quantity: 1 },
      { type: 'quest_status_changed', from: 'amulet_found', to: 'completed' },
      { type: 'coins_added', amount: QUEST_REWARD_COINS },
    ]);
    // The goblin survives: its death is not a quest condition.
    expect(returned.state.goblin.alive).toBe(true);
    expectRejected(returned.state, { type: 'return_amulet' }, 'quest_already_completed');
  });

  it('a failed check makes the goblin hostile and deaf to further talk', () => {
    const failed = act(accepted(), { type: 'persuade_goblin' }, rngForRolls([d20(10)]));
    expect(failed.state.goblin.disposition).toBe('hostile');
    expect(failed.state.goblin.hasAmulet).toBe(true);
    expect(isInCombat(failed.state)).toBe(false);
    expectRejected(failed.state, { type: 'persuade_goblin' }, 'goblin_hostile');
  });

  it('a critical failure makes the goblin attack', () => {
    const backfired = act(accepted(), { type: 'persuade_goblin' }, rngForRolls([d20(1)]));
    expect(backfired.events).toContainEqual({
      type: 'combat_started',
      reason: 'persuasion_backfired',
    });
    expect(isInCombat(backfired.state)).toBe(true);
  });

  it('a natural 20 succeeds even against a high DC', () => {
    const stats = { strength: 0, dexterity: 0, charisma: -5, constitution: 0 };
    const start = act(createInitialGameState(stats), { type: 'accept_quest' }).state;
    const result = act(start, { type: 'persuade_goblin' }, rngForRolls([d20(20)]));
    expect(result.state.goblin.disposition).toBe('friendly');
  });
});

describe('path 2: stealing', () => {
  it('a successful Dexterity check takes the amulet unnoticed', () => {
    // d20 11 + DEX 2 = 13 vs DC 13.
    const stolen = act(accepted(), { type: 'steal_amulet' }, rngForRolls([d20(11)]));
    expect(stolen.state.player.inventory).toEqual([{ id: 'ranger_amulet', quantity: 1 }]);
    expect(stolen.state.goblin).toMatchObject({ hasAmulet: false, disposition: 'neutral' });
    expect(stolen.state.quest.status).toBe('amulet_found');
    expect(act(stolen.state, { type: 'return_amulet' }).state.quest.status).toBe('completed');
  });

  it('a failed check starts a fight', () => {
    const caught = act(accepted(), { type: 'steal_amulet' }, rngForRolls([d20(10)]));
    expect(caught.events).toContainEqual({ type: 'combat_started', reason: 'theft_noticed' });
    expect(caught.state.goblin.disposition).toBe('hostile');
    expect(caught.state.player.inventory).toEqual([]);
  });

  it('cannot steal what the goblin no longer has', () => {
    const stolen = act(accepted(), { type: 'steal_amulet' }, rngForRolls([d20(15)])).state;
    expectRejected(stolen, { type: 'steal_amulet' }, 'goblin_has_no_amulet');
    expectRejected(stolen, { type: 'persuade_goblin' }, 'goblin_has_no_amulet');
  });
});

describe('path 3: combat', () => {
  it('a victory kills the goblin and drops the amulet', () => {
    let state = inCombat();
    expect(state.combat).toEqual({ round: 1 });
    expect(state.goblin.disposition).toBe('hostile');

    // Round 1: hero hits for d6 4 + 2 = 6 (goblin 9 → 3); goblin misses (d20 2 + 3 = 5).
    let round = act(state, { type: 'attack' }, rngForRolls([d20(14), d6(4), d20(2)]));
    expect(eventTypes(round.events)).toEqual(['attack', 'attack']);
    expect(round.state.goblin.hp.current).toBe(3);
    expect(round.state.player.hp.current).toBe(20);
    expect(round.state.combat).toEqual({ round: 2 });
    state = round.state;

    // Round 2: hero hits for d6 1 + 2 = 3 → goblin at 0, no counterattack.
    round = act(state, { type: 'attack' }, rngForRolls([d20(10), d6(1)]));
    expect(eventTypes(round.events)).toEqual([
      'attack',
      'combat_ended',
      'item_added',
      'quest_status_changed',
    ]);
    expect(round.events).toContainEqual({ type: 'combat_ended', outcome: 'victory' });
    expect(round.state.combat).toBeNull();
    expect(round.state.goblin).toMatchObject({ alive: false, hasAmulet: false });
    expect(round.state.goblin.hp.current).toBe(0);
    expect(round.state.quest.status).toBe('amulet_found');

    expectRejected(round.state, { type: 'start_combat' }, 'goblin_defeated');
    expectRejected(round.state, { type: 'persuade_goblin' }, 'goblin_defeated');
    expect(act(round.state, { type: 'return_amulet' }).state.quest.status).toBe('completed');
  });

  it('a defeat ends the game', () => {
    const fight = inCombat();
    const dying = { ...fight, player: { ...fight.player, hp: { current: 3, max: 20 } } };
    // Hero misses; goblin hits for d6 3 → 0 HP.
    const result = act(dying, { type: 'attack' }, rngForRolls([d20(4), d20(15), d6(3)]));
    expect(result.events.slice(-2)).toEqual([
      { type: 'combat_ended', outcome: 'defeat' },
      { type: 'player_defeated' },
    ]);
    expect(isGameOver(result.state)).toBe(true);
    expect(result.state.combat).toBeNull();
    expectRejected(result.state, { type: 'accept_quest' }, 'game_over');
    expectRejected(result.state, { type: 'attack' }, 'game_over');
  });

  it('fleeing ends the fight; the goblin keeps its wounds and grudge', () => {
    const wounded = act(inCombat(), { type: 'attack' }, rngForRolls([d20(15), d6(2), d20(2)]));
    // d20 8 + DEX 2 = 10 vs DC 10.
    const fled = act(wounded.state, { type: 'flee' }, rngForRolls([d20(8)]));
    expect(fled.events).toEqual([
      expect.objectContaining({ type: 'ability_check', purpose: 'flee' }),
      { type: 'combat_ended', outcome: 'fled' },
    ]);
    expect(fled.state.combat).toBeNull();
    expect(fled.state.goblin).toMatchObject({
      hp: { current: 5, max: 9 },
      alive: true,
      hasAmulet: true,
      disposition: 'hostile',
    });
    // The fight can be picked up again later.
    expect(isInCombat(act(fled.state, { type: 'start_combat' }).state)).toBe(true);
  });

  it('only attack and flee are allowed during a fight', () => {
    const state = inCombat();
    for (const action of [
      { type: 'open_chest' },
      { type: 'persuade_goblin' },
      { type: 'steal_amulet' },
      { type: 'start_combat' },
      { type: 'return_amulet' },
      { type: 'use_item', itemId: 'health_potion' },
    ] as const) {
      expectRejected(state, action, 'in_combat');
    }
  });

  it('attack and flee need a fight', () => {
    expectRejected(accepted(), { type: 'attack' }, 'not_in_combat');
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

describe('return_amulet', () => {
  it('requires a started quest and the amulet', () => {
    expectRejected(createInitialGameState(), { type: 'return_amulet' }, 'quest_not_started');
    expectRejected(accepted(), { type: 'return_amulet' }, 'missing_amulet');
  });

  it('works when the amulet was found before meeting the ranger', () => {
    const early = act(createInitialGameState(), { type: 'steal_amulet' }, rngForRolls([d20(18)]));
    expect(early.state.quest.status).toBe('not_started');
    expect(early.events.some((event) => event.type === 'quest_status_changed')).toBe(false);

    const accept = act(early.state, { type: 'accept_quest' });
    expect(accept.state.quest.status).toBe('amulet_found');
    expect(act(accept.state, { type: 'return_amulet' }).state.quest.status).toBe('completed');
  });
});

describe('determinism', () => {
  const script: GameAction[] = [
    { type: 'open_chest' },
    { type: 'accept_quest' },
    { type: 'start_combat' },
    ...Array.from({ length: 12 }, (): GameAction => ({ type: 'attack' })),
    { type: 'return_amulet' },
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
      let state = applyAction(createInitialGameState(), { type: 'start_combat' }, rng).state;
      while (state.combat !== null) state = applyAction(state, { type: 'attack' }, rng).state;
      if (!isGameOver(state)) wins += 1;
    }
    expect(wins / fights).toBeGreaterThan(0.8);
    expect(wins / fights).toBeLessThan(1);
  });
});
