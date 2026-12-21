import { describe, expect, it } from 'vitest';
import { createScriptedRng, createSeededRng } from '../rng/rng';
import { applyAction } from './applyAction';
import { ACTION_CHECKS, actionCheck, actionRejection, isActionAllowed } from './availability';
import { PERSUADE_GOBLIN_DC, STEAL_AMULET_DC } from './config';
import { createInitialGameState } from './state';
import type { GameAction, GameState } from './types';

const ALL_ACTIONS: readonly GameAction[] = [
  { type: 'accept_quest' },
  { type: 'open_chest' },
  { type: 'persuade_goblin' },
  { type: 'steal_amulet' },
  { type: 'start_combat' },
  { type: 'attack' },
  { type: 'flee' },
  { type: 'use_item', itemId: 'health_potion' },
  { type: 'use_item', itemId: 'herbs' },
  { type: 'use_item', itemId: 'ranger_amulet' },
  { type: 'return_amulet' },
];

const start = createInitialGameState();
const accepted = applyAction(start, { type: 'accept_quest' }, createScriptedRng([])).state;
const fighting = applyAction(accepted, { type: 'start_combat' }, createScriptedRng([])).state;
const wounded: GameState = {
  ...accepted,
  player: {
    ...accepted.player,
    hp: { current: 5, max: 20 },
    inventory: [
      { id: 'health_potion', quantity: 1 },
      { id: 'herbs', quantity: 2 },
    ],
  },
};
const defeated: GameState = {
  ...accepted,
  player: { ...accepted.player, hp: { current: 0, max: 20 } },
};
const hostile: GameState = { ...accepted, goblin: { ...accepted.goblin, disposition: 'hostile' } };
const goblinDead: GameState = {
  ...accepted,
  goblin: { ...accepted.goblin, alive: false, hasAmulet: false },
};

describe('actionRejection', () => {
  it('allows the opening moves of the adventure', () => {
    const allowed = ALL_ACTIONS.filter((action) => isActionAllowed(start, action)).map(
      (a) => a.type,
    );
    expect(allowed).toEqual([
      'accept_quest',
      'open_chest',
      'persuade_goblin',
      'steal_amulet',
      'start_combat',
    ]);
  });

  it('allows only attack and flee during a fight', () => {
    const allowed = ALL_ACTIONS.filter((action) => isActionAllowed(fighting, action)).map(
      (a) => a.type,
    );
    expect(allowed).toEqual(['attack', 'flee']);
    expect(actionRejection(fighting, { type: 'return_amulet' })).toBe('in_combat');
  });

  it('refuses everything once the game is over', () => {
    for (const action of ALL_ACTIONS) expect(actionRejection(defeated, action)).toBe('game_over');
  });

  it('explains goblin refusals', () => {
    expect(actionRejection(hostile, { type: 'persuade_goblin' })).toBe('goblin_hostile');
    expect(actionRejection(hostile, { type: 'steal_amulet' })).toBeNull();
    expect(actionRejection(goblinDead, { type: 'persuade_goblin' })).toBe('goblin_defeated');
    expect(actionRejection(goblinDead, { type: 'start_combat' })).toBe('goblin_defeated');
  });

  it('explains item refusals', () => {
    expect(actionRejection(wounded, { type: 'use_item', itemId: 'health_potion' })).toBeNull();
    expect(actionRejection(wounded, { type: 'use_item', itemId: 'herbs' })).toBe('item_not_usable');
    expect(actionRejection(accepted, { type: 'use_item', itemId: 'herbs' })).toBe('missing_item');
  });

  it('explains quest refusals', () => {
    expect(actionRejection(start, { type: 'return_amulet' })).toBe('quest_not_started');
    expect(actionRejection(accepted, { type: 'return_amulet' })).toBe('missing_amulet');
    expect(actionRejection(accepted, { type: 'accept_quest' })).toBe('quest_already_started');
  });

  it('agrees with applyAction on every action in many states', () => {
    const states = [start, accepted, fighting, wounded, defeated, hostile, goblinDead];
    for (const state of states) {
      for (const action of ALL_ACTIONS) {
        const result = applyAction(state, action, createSeededRng(7));
        const rejected = result.events.find((event) => event.type === 'action_rejected');
        const reason = rejected?.type === 'action_rejected' ? rejected.reason : null;
        expect(reason, `${action.type} in ${JSON.stringify(state)}`).toBe(
          actionRejection(state, action),
        );
      }
    }
  });
});

describe('ACTION_CHECKS', () => {
  it('lists the ability and DC the rules roll against', () => {
    expect(ACTION_CHECKS).toEqual({
      persuade_goblin: { ability: 'charisma', difficultyClass: PERSUADE_GOBLIN_DC },
      steal_amulet: { ability: 'dexterity', difficultyClass: STEAL_AMULET_DC },
    });
  });
});

describe('actionCheck', () => {
  it('returns the check of check actions only', () => {
    expect(actionCheck({ type: 'steal_amulet' })).toEqual(ACTION_CHECKS.steal_amulet);
    expect(actionCheck({ type: 'start_combat' })).toBeNull();
  });
});
