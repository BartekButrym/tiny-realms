import { describe, expect, it } from 'vitest';
import { applyAction } from '../game/applyAction';
import { createInitialGameState, isInCombat } from '../game/state';
import type { GameEvent, GameState } from '../game/types';
import { gainXp, raiseAbility } from '../progression/progression';
import { createSeededRng } from '../rng/rng';
import { ABILITIES } from '../stats/stats';
import duels from './fixtures/duelsBeforeStage13.json';

/** The same wording as in the fixture. */
function describeStep(event: GameEvent): string[] {
  if (event.type === 'attack') {
    const { attackerId, targetId, roll, outcome, damage, targetHp } = event.attack;
    const dealt = damage ? `, d6 ${damage.rolls.join('+')} = ${damage.total}` : '';
    return [
      `${attackerId} d20 ${roll.natural} = ${roll.total} vs ${roll.target} ${outcome}${dealt}, ${targetId} ${targetHp.current}/${targetHp.max}`,
    ];
  }
  if (event.type === 'ability_check') {
    const { natural, total, target, outcome } = event.check;
    return [`flee d20 ${natural} = ${total} vs ${target} ${outcome}`];
  }
  return [];
}

/**
 * Written by the game as it was before stage 13 (commit b8fa658). One against one has to go on
 * exactly as before: the same dice in the same order, with the same results.
 */
describe('a duel with the goblin', () => {
  it.each(duels)('of seed $seed is the same as before party combat', (duel) => {
    let used = 0;
    const seeded = createSeededRng(duel.seed);
    const rng = () => {
      used += 1;
      return seeded();
    };
    let state: GameState = createInitialGameState();
    state = { ...state, player: gainXp(state.player, duel.xp) };
    const raised: Partial<Record<string, number>> = duel.raised;
    for (const ability of ABILITIES) {
      for (let i = 0; i < (raised[ability] ?? 0); i += 1) {
        state = { ...state, player: raiseAbility(state.player, ability) };
      }
    }
    state = applyAction(state, { type: 'start_combat', encounterId: 'goblin' }, rng).state;

    const steps: string[] = [];
    let outcome: string | null = null;
    for (let round = 1; isInCombat(state); round += 1) {
      const flees = duel.fleesEveryThirdRound && round % 3 === 0;
      const result = applyAction(
        state,
        flees ? { type: 'flee' } : { type: 'attack', targetId: 'goblin' },
        rng,
      );
      ({ state } = result);
      steps.push(...result.events.flatMap(describeStep));
      const ended = result.events.find((event) => event.type === 'combat_ended');
      if (ended?.type === 'combat_ended') ({ outcome } = ended);
    }
    expect({ steps, outcome, randomNumbers: used }).toEqual({
      steps: duel.steps,
      outcome: duel.outcome,
      randomNumbers: duel.randomNumbers,
    });
  });
});
