import { describe, expect, it } from 'vitest';
import { questState, type GameState } from '@tiny-realms/engine';
import { beforeTheEnding } from '../../test/quests';
import { endingSummary } from './screens';

const base = beforeTheEnding();
const finished = (approach: string): GameState => ({
  ...base,
  quests: {
    ...base.quests,
    silent_mine: { ...questState(base, 'silent_mine'), status: 'completed', approach },
  },
});

describe('ending summary', () => {
  it.each([
    ['collapse_shaft', /brought down the old shaft/],
    ['fight_cyclops', /beat the cyclops/],
  ])('tells how the mine was freed: %s', (approach, text) => {
    expect(endingSummary(finished(approach)).lines[0]).toMatch(text);
  });

  it('ends with the quests done, the hero health and coins from the engine', () => {
    const state = finished('fight_cyclops');
    const { title, lines } = endingSummary({ ...state, player: { ...state.player, coins: 17 } });
    expect(title).toBe('Quest completed: The Silent Mine');
    // The bridge and the mine; the others can still be done afterwards.
    expect(lines.at(-2)).toBe('Quests completed: 2 of 6');
    expect(lines.at(-1)).toBe(
      `Health: ${base.player.hp.current}/${base.player.hp.max} · Coins: 17`,
    );
  });
});
