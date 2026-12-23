import { describe, expect, it } from 'vitest';
import { FIGHTER, FIGHTS, TALKER, healsAndStrikes, winRate } from './fixtures/simulateFights';

/**
 * The same fights as in `balance.test.ts` with Mira, who heals a hero at half of the HP or less and
 * strikes otherwise. Her numbers are those of docs/EXPANSION.md, section 13; with them every fight
 * is well above the 75-95%, which is the aim only for a hero alone (decided in stage 17): her extra
 * turn decides, not her numbers.
 */
describe(`win rate with Mira in ${FIGHTS} fights`, () => {
  it.each([
    { encounter: 'lake_crabs', level: 2, fighter: 0.995, talker: 0.99 },
    { encounter: 'fen_mushrooms', level: 3, fighter: 0.999, talker: 0.997 },
    { encounter: 'fen_bats', level: 3, fighter: 0.998, talker: 0.992 },
    { encounter: 'ridge_bats', level: 4, fighter: 0.998, talker: 0.991 },
    { encounter: 'mine_skulls', level: 4, fighter: 0.997, talker: 0.986 },
    { encounter: 'fen_ghost', level: 3, fighter: 0.998, talker: 0.991 },
    { encounter: 'silent_mine', level: 4, fighter: 0.993, talker: 0.952 },
    { encounter: 'silent_mine', level: 5, fighter: 0.997, talker: 0.968 },
  ])('$encounter at level $level', ({ encounter, level, fighter, talker }) => {
    expect(winRate(encounter, level, FIGHTER, healsAndStrikes)).toBeCloseTo(fighter, 2);
    expect(winRate(encounter, level, TALKER, healsAndStrikes)).toBeCloseTo(talker, 2);
  });
});
