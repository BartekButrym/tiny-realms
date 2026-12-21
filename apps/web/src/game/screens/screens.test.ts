import { describe, expect, it } from 'vitest';
import { createInitialGameState, type GameState } from '@tiny-realms/engine';
import { amuletWay, endingSummary } from './screens';

const base = createInitialGameState();
const withGoblin = (goblin: Partial<GameState['goblin']>): GameState => ({
  ...base,
  goblin: { ...base.goblin, ...goblin },
});

describe('ending summary', () => {
  it('tells how the amulet came back from what happened to the goblin', () => {
    expect(amuletWay(withGoblin({ alive: false }))).toBe('combat');
    expect(amuletWay(withGoblin({ disposition: 'friendly', hasAmulet: false }))).toBe('persuasion');
    expect(amuletWay(withGoblin({ hasAmulet: false }))).toBe('theft');
  });

  it('ends with the hero health and coins from the engine', () => {
    const state: GameState = { ...base, player: { ...base.player, coins: 17 } };
    const { title, lines } = endingSummary(state);
    expect(title).toBe('Quest ukończony: Zaginiony amulet');
    expect(lines.at(-1)).toBe(
      `Zdrowie: ${base.player.hp.current}/${base.player.hp.max} · Monety: 17`,
    );
  });
});
