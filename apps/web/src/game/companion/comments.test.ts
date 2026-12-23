import { describe, expect, it } from 'vitest';
import { resolveD20, type GameEvent } from '@tiny-realms/engine';
import { healingComment, questComment } from './comments';

type Healing = Extract<GameEvent, { type: 'companion_healing' }>;
const healing = (natural: number, patch: Partial<Healing> = {}): Healing => {
  const check = resolveD20(natural, [{ source: 'healing', value: 3 }], 11);
  return {
    type: 'companion_healing',
    check,
    roll: check.success ? { rolls: [4], modifier: 3, total: 7 } : null,
    hp: { current: 12, max: 20 },
    attemptsLeft: 2,
    ...patch,
  };
};

describe('healingComment', () => {
  it('is about how it went', () => {
    const said = [healing(20), healing(12), healing(3)].map((event) => healingComment(event, 0));
    expect(new Set(said).size).toBe(3);
  });

  it('does not repeat itself right away', () => {
    for (const natural of [20, 12, 3]) {
      expect(healingComment(healing(natural), 0)).not.toBe(healingComment(healing(natural), 1));
    }
  });

  it('says so when that was the last attempt', () => {
    expect(healingComment(healing(3, { attemptsLeft: 0 }), 0)).toMatch(/rest/);
    expect(healingComment(healing(12, { attemptsLeft: 0 }), 0)).toMatch(/rest/);
  });
});

describe('questComment', () => {
  it('has something to say on every step of the quests she can be there for', () => {
    for (const questId of ['lost_amulet', 'broken_bridge', 'crab_trouble', 'silent_mine']) {
      for (const status of ['active', 'ready_to_turn_in', 'completed'] as const) {
        expect(questComment(questId, status, null), `${questId} ${status}`).toBeTruthy();
      }
    }
  });

  it('leaves the talks about her own quest to the talks', () => {
    expect(questComment('fen_lights', 'active', null)).toBeNull();
    expect(questComment('fen_lights', 'completed', null)).toBeNull();
    expect(questComment('fen_lights', 'ready_to_turn_in', 'comfort_ghost')).toBeTruthy();
  });

  it('knows how the mine was freed', () => {
    const said = ['treat_wound', 'collapse_shaft', 'fight_cyclops'].map((way) =>
      questComment('silent_mine', 'ready_to_turn_in', way),
    );
    expect(new Set(said).size).toBe(3);
  });
});
