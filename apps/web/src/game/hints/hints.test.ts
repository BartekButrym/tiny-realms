import { describe, expect, it } from 'vitest';
import { createInitialGameState, type GameState } from '@tiny-realms/engine';
import { fightWith } from '../../test/enemies';
import { HINT_IDS, dueHint, loadSeenHints, type HintId, type HintMoment } from './hints';

const start = createInitialGameState();
const at = (rules: GameState, regions = 1): HintMoment => ({ rules, regions });
const seen = (...ids: HintId[]) => ids;

describe('dueHint', () => {
  it('begins with walking, and has nothing more to say at first', () => {
    expect(dueHint(at(start), [])).toBe('move');
    expect(dueHint(at(start), seen('move'))).toBeNull();
  });

  it('explains a panel when it is first of use', () => {
    const quest = { ...start.quests.lost_amulet, status: 'active' } as GameState['quests'][string];
    const active = { ...start, quests: { ...start.quests, lost_amulet: quest } };
    expect(dueHint(at(active), seen('move'))).toBe('journal');
    const levelled = { ...start, player: { ...start.player, unspentPoints: 1 } };
    expect(dueHint(at(levelled), seen('move'))).toBe('points');
    expect(dueHint(at(start, 2), seen('move'))).toBe('map');
  });

  it('tells a hurt hero where to rest, and what Mira can do', () => {
    const hp = { current: 10, max: 20 };
    const hurt = { ...start, player: { ...start.player, hp } };
    expect(dueHint(at(hurt), seen('move'))).toBe('rest');
    const together: GameState = {
      ...start,
      companion: { ...start.companion, status: 'following' },
    };
    expect(dueHint(at(together), seen('move'))).toBe('companion');
  });

  it('only talks about the fight in a fight', () => {
    const fight = { ...start, combat: fightWith(start, 'lake_crabs') };
    expect(dueHint(at(fight), [])).toBe('fight');
    expect(dueHint(at(fight), seen('fight'))).toBeNull();
  });
});

describe('loadSeenHints', () => {
  const stored = (value: string | null) => ({ getItem: () => value });

  it('reads the known ones and falls back to none', () => {
    expect(loadSeenHints(stored('["move","gone"]'))).toEqual(['move']);
    expect(loadSeenHints(stored(JSON.stringify(HINT_IDS)))).toEqual(HINT_IDS);
    for (const bad of [null, '{', '{"move":true}']) expect(loadSeenHints(stored(bad))).toEqual([]);
    expect(loadSeenHints(undefined)).toEqual([]);
  });
});
