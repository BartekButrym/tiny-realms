import { describe, expect, it } from 'vitest';
import { enemyState } from '../enemy/enemies';
import type { EnemyState } from '../enemy/types';
import { createScriptedRng, createSeededRng } from '../rng/rng';
import { applyAction } from './applyAction';
import { actionCheck, actionRejection, isActionAllowed } from './availability';
import { PERSUADE_GOBLIN_DC, STEAL_AMULET_DC } from './config';
import { createInitialGameState } from './state';
import type { GameAction, GameState } from './types';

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

const ALL_ACTIONS: readonly GameAction[] = [
  ACCEPT,
  { type: 'open_chest' },
  PERSUADE,
  STEAL,
  { type: 'start_combat', encounterId: 'goblin' },
  { type: 'attack', targetId: 'goblin' },
  { type: 'attack', targetId: 'lake_crab_1' },
  { type: 'flee' },
  { type: 'rest', place: 'camp' },
  { type: 'rest', place: 'inn' },
  { type: 'wake_up' },
  { type: 'use_item', itemId: 'health_potion' },
  { type: 'use_item', itemId: 'herbs' },
  { type: 'use_item', itemId: 'ranger_amulet' },
  TURN_IN,
  { type: 'talk_to', characterId: 'ranger' },
  { type: 'reach_place', placeId: 'ruins' },
  { type: 'spend_ability_point', ability: 'strength' },
];

const start = createInitialGameState();
const accepted = applyAction(start, ACCEPT, createScriptedRng([])).state;
const fighting = applyAction(
  accepted,
  { type: 'start_combat', encounterId: 'goblin' },
  createScriptedRng([]),
).state;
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
const withGoblin = (patch: Partial<EnemyState>): GameState => ({
  ...accepted,
  enemies: { ...accepted.enemies, goblin: { ...enemyState(accepted, 'goblin'), ...patch } },
});
const hostile = withGoblin({ disposition: 'hostile' });
const goblinDead = withGoblin({ hp: { current: 0, max: 9 }, items: [] });
const withPoint: GameState = { ...accepted, player: { ...accepted.player, unspentPoints: 1 } };

describe('actionRejection', () => {
  it('allows the opening moves of the adventure', () => {
    const allowed = ALL_ACTIONS.filter((action) => isActionAllowed(start, action)).map(
      (a) => a.type,
    );
    expect(allowed).toEqual([
      'accept_quest',
      'open_chest',
      'attempt_approach',
      'attempt_approach',
      'start_combat',
      'rest',
      'talk_to',
      'reach_place',
    ]);
  });

  it('allows only attack and flee during a fight', () => {
    const allowed = ALL_ACTIONS.filter((action) => isActionAllowed(fighting, action)).map(
      (a) => a.type,
    );
    expect(allowed).toEqual(['attack', 'flee']);
    expect(actionRejection(fighting, TURN_IN)).toBe('in_combat');
  });

  it('allows a fallen hero only to wake up', () => {
    for (const action of ALL_ACTIONS) {
      expect(actionRejection(defeated, action)).toBe(
        action.type === 'wake_up' ? null : 'hero_fallen',
      );
    }
    expect(actionRejection(start, { type: 'wake_up' })).toBe('hero_not_fallen');
  });

  it('explains goblin refusals', () => {
    expect(actionRejection(hostile, PERSUADE)).toBe('enemy_hostile');
    expect(actionRejection(hostile, STEAL)).toBeNull();
    expect(actionRejection(goblinDead, PERSUADE)).toBe('enemy_defeated');
    expect(actionRejection(goblinDead, { type: 'start_combat', encounterId: 'goblin' })).toBe(
      'enemy_defeated',
    );
  });

  it('explains item refusals', () => {
    expect(actionRejection(wounded, { type: 'use_item', itemId: 'health_potion' })).toBeNull();
    expect(actionRejection(wounded, { type: 'use_item', itemId: 'herbs' })).toBe('item_not_usable');
    expect(actionRejection(accepted, { type: 'use_item', itemId: 'herbs' })).toBe('missing_item');
  });

  it('explains quest refusals', () => {
    expect(actionRejection(start, TURN_IN)).toBe('quest_not_started');
    expect(actionRejection(accepted, TURN_IN)).toBe('quest_not_finished');
    expect(actionRejection(accepted, ACCEPT)).toBe('quest_already_started');
  });

  it('agrees with applyAction on every action in many states', () => {
    const states = [start, accepted, fighting, wounded, defeated, hostile, goblinDead, withPoint];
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

describe('actionCheck', () => {
  it('gives the ability and DC the rules roll against', () => {
    expect(actionCheck(start, PERSUADE)).toEqual({
      ability: 'charisma',
      difficultyClass: PERSUADE_GOBLIN_DC,
    });
    expect(actionCheck(start, STEAL)).toEqual({
      ability: 'dexterity',
      difficultyClass: STEAL_AMULET_DC,
    });
  });

  it('is null for actions without a check', () => {
    expect(actionCheck(start, { type: 'start_combat', encounterId: 'goblin' })).toBeNull();
    expect(actionCheck(start, ACCEPT)).toBeNull();
  });
});
