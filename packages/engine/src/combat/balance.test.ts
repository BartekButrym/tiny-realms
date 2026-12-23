import { describe, expect, it } from 'vitest';
import { FIGHTER, FIGHTS, TALKER, winRate } from './fixtures/simulateFights';

/**
 * The balance of the encounters (docs/EXPANSION.md, section 10) for a hero who fights alone; with
 * Mira: `balanceWithMira.test.ts`.
 */
describe(`win rate in ${FIGHTS} fights`, () => {
  // Measured with this seed; the aim is 0.75 to 0.95 for the expected hero.
  it.each([
    { encounter: 'lake_crabs', level: 2, fighter: 0.824, talker: 0.717 },
    { encounter: 'fen_mushrooms', level: 3, fighter: 0.867, talker: 0.699 },
    { encounter: 'fen_bats', level: 3, fighter: 0.872, talker: 0.701 },
    { encounter: 'ridge_bats', level: 4, fighter: 0.89, talker: 0.635 },
    { encounter: 'mine_skulls', level: 4, fighter: 0.861, talker: 0.555 },
    { encounter: 'fen_ghost', level: 3, fighter: 0.824, talker: 0.625 },
    { encounter: 'silent_mine', level: 5, fighter: 0.77, talker: 0.329 },
  ])('$encounter at level $level', ({ encounter, level, fighter, talker }) => {
    const rate = winRate(encounter, level, FIGHTER);
    expect(rate).toBeCloseTo(fighter, 2);
    expect(rate).toBeGreaterThanOrEqual(0.75);
    expect(rate).toBeLessThanOrEqual(0.95);
    expect(winRate(encounter, level, TALKER)).toBeCloseTo(talker, 2);
  });

  it('the goblin is as weak as it has always been', () => {
    expect(winRate('goblin', 1, FIGHTER)).toBeCloseTo(0.96, 2);
    expect(winRate('goblin', 2, FIGHTER)).toBeCloseTo(0.99, 2);
  });
});
