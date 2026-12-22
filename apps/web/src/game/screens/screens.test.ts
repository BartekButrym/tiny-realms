import { describe, expect, it } from 'vitest';
import { createInitialGameState, type GameState } from '@tiny-realms/engine';
import { withAmuletQuest } from '../../test/quests';
import { endingSummary } from './screens';

const base = createInitialGameState();

describe('ending summary', () => {
  it.each([
    ['persuade_goblin', /handed the amulet back willingly/],
    ['steal_amulet', /before it noticed/],
    ['fight_goblin', /fell in battle/],
  ])('tells how the amulet came back: %s', (approach, text) => {
    expect(endingSummary(withAmuletQuest(base, { approach })).lines[0]).toMatch(text);
  });

  it('ends with the hero health and coins from the engine', () => {
    const state: GameState = { ...base, player: { ...base.player, coins: 17 } };
    const { title, lines } = endingSummary(state);
    expect(title).toBe('Quest completed: The Lost Amulet');
    expect(lines.at(-1)).toBe(
      `Health: ${base.player.hp.current}/${base.player.hp.max} · Coins: 17`,
    );
  });
});
