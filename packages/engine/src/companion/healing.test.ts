import { describe, expect, it } from 'vitest';
import { applyAction } from '../game/applyAction';
import { createInitialGameState } from '../game/state';
import type { GameAction, GameState } from '../game/types';
import { rngForRolls, type ScriptedRoll } from '../rng/rng';
import type { CompanionState } from './types';

const d20 = (value: number): ScriptedRoll => ({ sides: 20, value });
const d6 = (value: number): ScriptedRoll => ({ sides: 6, value });
const HEAL: GameAction = { type: 'companion_heal' };
const act = (state: GameState, action: GameAction, rolls: readonly ScriptedRoll[] = []) =>
  applyAction(state, action, rngForRolls(rolls));

const start = createInitialGameState();
/** The hero with this many HP out of 20, and Mira beside them. */
const wounded = (hp: number, patch: Partial<CompanionState> = {}): GameState => ({
  ...start,
  player: { ...start.player, hp: { current: hp, max: 20 } },
  companion: { ...start.companion, status: 'following', ...patch },
});

describe('healing by the companion', () => {
  it('rolls d20 + 3 against DC 11 and heals d6 + 3 on a success', () => {
    const { state, events } = act(wounded(5), HEAL, [d20(8), d6(4)]);
    expect(state.player.hp).toEqual({ current: 12, max: 20 });
    expect(state.companion.healingAttempts).toBe(2);
    expect(events).toEqual([
      {
        type: 'companion_healing',
        check: {
          natural: 8,
          modifiers: [{ source: 'healing', value: 3 }],
          modifierTotal: 3,
          total: 11,
          target: 11,
          outcome: 'success',
          success: true,
        },
        roll: { rolls: [4], modifier: 3, total: 7 },
        hp: { current: 12, max: 20 },
        attemptsLeft: 2,
      },
    ]);
  });

  it('heals 2d6 + 3 on a natural 20', () => {
    const { state, events } = act(wounded(2), HEAL, [d20(20), d6(5), d6(6)]);
    expect(state.player.hp.current).toBe(16);
    expect(events).toMatchObject([
      { check: { outcome: 'critical_success' }, roll: { rolls: [5, 6], total: 14 } },
    ]);
  });

  it.each([7, 1])('heals nothing on a roll of %i, but uses up the attempt', (natural) => {
    const { state, events } = act(wounded(5), HEAL, [d20(natural)]);
    expect(state.player.hp.current).toBe(5);
    expect(state.companion.healingAttempts).toBe(2);
    expect(events).toMatchObject([{ check: { success: false }, roll: null, attemptsLeft: 2 }]);
  });

  it('never heals above the maximum', () => {
    expect(act(wounded(18), HEAL, [d20(15), d6(6)]).state.player.hp.current).toBe(20);
  });

  it.each([
    ['without attempts left', wounded(5, { healingAttempts: 0 }), 'no_healing_attempts'],
    ['at full HP', wounded(20), 'full_health'],
    ['while she waits at the inn', wounded(5, { status: 'waiting' }), 'companion_not_following'],
    ['before the hero has met her', wounded(5, { status: 'unmet' }), 'companion_not_following'],
    ['once the hero has fallen', wounded(0), 'hero_fallen'],
  ])('is refused %s, without a roll', (_, state, reason) => {
    const result = act(state, HEAL);
    expect(result.state).toBe(state);
    expect(result.events).toEqual([{ type: 'action_rejected', action: 'companion_heal', reason }]);
  });

  it('has its attempts and her own HP back after a rest, by the fire and at the inn', () => {
    const tired = wounded(5, { healingAttempts: 0, hp: { current: 3, max: 14 } });
    const rich = { ...tired, player: { ...tired.player, coins: 5 } };
    for (const place of ['camp', 'inn'] as const) {
      const { companion } = act(rich, { type: 'rest', place }).state;
      expect(companion.healingAttempts).toBe(3);
      expect(companion.hp).toEqual({ current: 14, max: 14 });
    }
  });

  it('does not get its attempts back when the hero wakes up after a defeat', () => {
    const fallen = wounded(0, { healingAttempts: 1 });
    expect(act(fallen, { type: 'wake_up' }).state.companion.healingAttempts).toBe(1);
  });
});
