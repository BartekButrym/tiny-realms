import { describe, expect, it } from 'vitest';
import { applyAction, restoreGameState } from '../game/applyAction';
import { COMPANION } from '../game/config';
import { createInitialGameState } from '../game/state';
import type { GameAction, GameState } from '../game/types';
import { MIRA_FREE } from '../quest/flags';
import { questState } from '../quest/progress';
import { rngForRolls } from '../rng/rng';
import { companionMaxHp, isCompanionFollowing } from './companion';

const act = (state: GameState, action: GameAction) => applyAction(state, action, rngForRolls([]));
const statusOf = (state: GameState) => state.companion.status;

/** Mira is free, and the hero is about to tell the innkeeper. */
function beforeTheNews(): GameState {
  const freed: GameState = { ...createInitialGameState(), flags: [MIRA_FREE] };
  return act(freed, { type: 'accept_quest', questId: 'lost_healer' }).state;
}
const rescued = () => act(beforeTheNews(), { type: 'turn_in_quest', questId: 'lost_healer' }).state;

describe('the companion', () => {
  it('is nobody the hero could ask before the quest of the lost healer is completed', () => {
    const before = beforeTheNews();
    expect(statusOf(before)).toBe('unmet');
    const { state, events } = act(before, { type: 'recruit_companion' });
    expect(state).toBe(before);
    expect(events).toEqual([
      { type: 'action_rejected', action: 'recruit_companion', reason: 'companion_unavailable' },
    ]);
  });

  it('can be asked once that quest is completed', () => {
    expect(statusOf(rescued())).toBe('available');
  });

  it('follows when asked, and not twice', () => {
    const { state, events } = act(rescued(), { type: 'recruit_companion' });
    expect(statusOf(state)).toBe('following');
    expect(isCompanionFollowing(state)).toBe(true);
    expect(events).toEqual([{ type: 'companion_joined' }]);
    expect(act(state, { type: 'recruit_companion' }).events).toMatchObject([
      { reason: 'companion_already_following' },
    ]);
  });

  it('waits when sent away, and comes along again', () => {
    const following = act(rescued(), { type: 'recruit_companion' }).state;
    const { state, events } = act(following, { type: 'dismiss_companion' });
    expect(statusOf(state)).toBe('waiting');
    expect(events).toEqual([{ type: 'companion_left' }]);
    expect(act(state, { type: 'dismiss_companion' }).events).toMatchObject([
      { reason: 'companion_not_following' },
    ]);
    expect(statusOf(act(state, { type: 'recruit_companion' }).state)).toBe('following');
  });

  it('neither joins nor leaves in the middle of a fight', () => {
    const fighting = act(rescued(), { type: 'start_combat', encounterId: 'lake_crabs' }).state;
    expect(act(fighting, { type: 'recruit_companion' }).events).toMatchObject([
      { reason: 'in_combat' },
    ]);
  });

  it('has 14 HP and 2 more for every level of the hero, from the start and as they come', () => {
    expect([1, 2, 3, 4, 5].map(companionMaxHp)).toEqual([14, 16, 18, 20, 22]);
    const start = createInitialGameState();
    expect(start.companion.hp).toEqual({ current: 14, max: 14 });
    // The quest brings 150 XP: level 2.
    const hurt = {
      ...beforeTheNews(),
      companion: { ...start.companion, hp: { current: 5, max: 14 } },
    };
    const { state } = act(hurt, { type: 'turn_in_quest', questId: 'lost_healer' });
    expect(state.player.level).toBe(2);
    expect(state.companion.hp).toEqual({ current: 7, max: 16 });
  });

  it('starts with all of the healing attempts', () => {
    expect(createInitialGameState().companion.healingAttempts).toBe(COMPANION.healingAttempts);
    expect(COMPANION.healingAttempts).toBe(3);
  });

  it('is available in a restored state whose quest was completed long ago', () => {
    const start = createInitialGameState();
    const lost_healer = { ...questState(start, 'lost_healer'), status: 'completed' as const };
    const old = { ...start, quests: { ...start.quests, lost_healer } };
    expect(statusOf(restoreGameState(old))).toBe('available');
  });
});
