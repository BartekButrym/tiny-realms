import { describe, expect, it } from 'vitest';
import { enemyState } from '../enemy/enemies';
import { applyAction } from '../game/applyAction';
import { actionCheck, actionRejection } from '../game/availability';
import { createInitialGameState } from '../game/state';
import type { GameAction, GameState } from '../game/types';
import { MINE_FREE } from '../quest/flags';
import { QUESTS } from '../quest/definitions';
import type { QuestStatus } from '../quest/types';
import { rngForRolls, type ScriptedRoll } from '../rng/rng';
import type { CompanionStatus } from './types';

const d20 = (value: number): ScriptedRoll => ({ sides: 20, value });
const act = (state: GameState, action: GameAction, ...rolls: ScriptedRoll[]) =>
  applyAction(state, action, rngForRolls(rolls));
const attempt = (questId: string, approachId: string): GameAction => ({
  type: 'attempt_approach',
  questId,
  approachId,
});

const LURE = attempt('crab_trouble', 'lure_crabs');
const COMFORT = attempt('fen_lights', 'comfort_ghost');
const TREAT = attempt('silent_mine', 'treat_wound');

/** The hero of level 1 with every quest open, and Mira wherever `status` says. */
function game(status: CompanionStatus): GameState {
  const start = createInitialGameState();
  const open = (id: string, to: QuestStatus) => {
    const quest = start.quests[id];
    if (!quest) throw new Error(id);
    return { ...quest, status: to, known: true };
  };
  return {
    ...start,
    companion: { ...start.companion, status },
    quests: {
      ...start.quests,
      crab_trouble: open('crab_trouble', 'active'),
      broken_bridge: open('broken_bridge', 'active'),
      lost_healer: open('lost_healer', status === 'unmet' ? 'active' : 'completed'),
      fen_lights: open('fen_lights', 'active'),
      silent_mine: open('silent_mine', 'active'),
    },
  };
}

describe("Mira's help with a check", () => {
  it('is a modifier of its own on the checks marked for her', () => {
    const { state, events } = act(game('following'), LURE, d20(8));
    expect(events[0]).toMatchObject({
      type: 'ability_check',
      check: {
        modifiers: [
          { source: 'dexterity', value: 2 },
          { source: 'companion', value: 2 },
        ],
        total: 12,
        target: 12,
        success: true,
      },
    });
    expect(state.quests.crab_trouble?.approach).toBe('lure_crabs');
  });

  it.each(['unmet', 'available', 'waiting'] as const)('is not there while she is %s', (status) => {
    const { events } = act(game(status), LURE, d20(8));
    expect(events[0]).toMatchObject({
      check: { modifiers: [{ source: 'dexterity', value: 2 }], total: 10, success: false },
    });
    expect(actionCheck(game(status), LURE)).toEqual({ ability: 'dexterity', difficultyClass: 12 });
  });

  it('is told before the roll', () => {
    expect(actionCheck(game('following'), LURE)).toEqual({
      ability: 'dexterity',
      difficultyClass: 12,
      assistBonus: 2,
    });
  });

  it('is marked on three checks, none of them with a lower DC as well', () => {
    const checks = Object.values(QUESTS)
      .flatMap(({ approaches }) => approaches)
      .flatMap((approach) => (approach.type === 'check' ? [approach] : []));
    expect(checks.filter((one) => one.companionAssists).map(({ id }) => id)).toEqual([
      'lift_stones',
      'lure_crabs',
      'collapse_shaft',
    ]);
    for (const one of checks) {
      expect(one.companionAssists && one.difficultyClassWithCompanion, one.id).toBeFalsy();
    }
  });
});

describe('the ghost with Mira', () => {
  it('listens more easily: DC 10 instead of 13, and no bonus on top', () => {
    expect(actionCheck(game('following'), COMFORT)).toEqual({
      ability: 'charisma',
      difficultyClass: 10,
    });
    expect(actionCheck(game('waiting'), COMFORT)?.difficultyClass).toBe(13);
    const { events } = act(game('following'), COMFORT, d20(9));
    expect(events[0]).toMatchObject({
      check: { modifiers: [{ source: 'charisma', value: 1 }], target: 10, success: true },
    });
    expect(act(game('available'), COMFORT, d20(9)).events[0]).toMatchObject({
      check: { target: 13, success: false },
    });
  });
});

describe('treating the wound of the cyclops', () => {
  it('frees the mine without a roll or a fight', () => {
    const { state, events } = act(game('following'), TREAT);
    expect(state.combat).toBeNull();
    expect(state.flags).toContain(MINE_FREE);
    expect(state.quests.silent_mine).toMatchObject({
      status: 'ready_to_turn_in',
      approach: 'treat_wound',
    });
    expect(events.map(({ type }) => type)).not.toContain('ability_check');
    expect(state.companion).toEqual(game('following').companion);
  });

  it.each(['unmet', 'available', 'waiting'] as const)('takes Mira, who is %s', (status) => {
    expect(actionRejection(game(status), TREAT)).toBe('companion_not_following');
  });

  it('is too late once the cyclops is hostile, also after an escape', () => {
    const fight: GameAction = { type: 'start_combat', encounterId: 'silent_mine' };
    const fled = act(act(game('following'), fight).state, { type: 'flee' }, d20(15)).state;
    expect(enemyState(fled, 'mine_cyclops').disposition).toBe('hostile');
    expect(actionRejection(fled, TREAT)).toBe('enemy_hostile');
    const shaft = attempt('silent_mine', 'collapse_shaft');
    const failed = act(game('following'), shaft, d20(5)).state;
    expect(actionRejection(act(failed, { type: 'flee' }, d20(15)).state, TREAT)).toBe(
      'enemy_hostile',
    );
  });

  it('leaves nobody to fight', () => {
    const { state } = act(game('following'), TREAT);
    expect(actionRejection(state, { type: 'start_combat', encounterId: 'silent_mine' })).toBe(
      'enemy_defeated',
    );
  });
});

describe('sending Mira to the inn', () => {
  it('ends her help until she is asked again, and keeps her wounds and attempts', () => {
    const tired = game('following');
    const companion = { ...tired.companion, healingAttempts: 1, hp: { current: 6, max: 14 } };
    const sent = act({ ...tired, companion }, { type: 'dismiss_companion' });
    expect(sent.events).toEqual([{ type: 'companion_left' }]);
    expect(sent.state.companion).toEqual({ ...companion, status: 'waiting' });
    expect(actionCheck(sent.state, LURE)).not.toHaveProperty('assistBonus');
    const again = act(sent.state, { type: 'recruit_companion' });
    expect(again.state.companion).toEqual(companion);
    expect(act(again.state, LURE, d20(8)).events[0]).toMatchObject({ check: { success: true } });
  });
});
