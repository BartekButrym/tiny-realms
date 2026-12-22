import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../enemy/definitions';
import { enemyState, isEnemyStanding } from '../enemy/enemies';
import type { EncounterCatalog, EnemyKind } from '../enemy/types';
import { applyAction } from '../game/applyAction';
import { LEVEL_XP } from '../game/config';
import { createInitialGameState, isHeroFallen, isInCombat } from '../game/state';
import type { GameState } from '../game/types';
import { gainXp, raiseAbility } from '../progression/progression';
import { createSeededRng } from '../rng/rng';
import type { Ability } from '../stats/stats';

/**
 * The balance of the encounters (docs/EXPANSION.md, section 10): a rested hero without potions, who
 * always strikes the weakest enemy and never flees. The expected hero puts the ability points into
 * Strength and Dexterity in turn; the other one puts none of them into fighting.
 */
const FIGHTS = 10_000;

/** The fights of the quests of stage 14, which are not in the world yet. */
const planned = (id: string, ...kinds: [EnemyKind, ...EnemyKind[]]): EncounterCatalog => {
  const [first, ...rest] = kinds.map((kind, i) => ({
    id: `${id}_${i}`,
    kind,
    xp: 0,
    disposition: 'hostile' as const,
    items: [],
  }));
  if (!first) throw new Error('An encounter needs an enemy');
  return { [id]: { id, enemies: [first, ...rest] } };
};
const CATALOG: EncounterCatalog = {
  ...ENCOUNTERS,
  ...planned('fen_ghost', 'ghost'),
  ...planned('silent_mine', 'cyclops', 'skull', 'skull'),
};

const FIGHTER: readonly Ability[] = ['strength', 'dexterity', 'strength', 'dexterity'];
const TALKER: readonly Ability[] = ['charisma', 'charisma', 'charisma', 'charisma'];

function heroAt(level: number, points: readonly Ability[]): GameState {
  const start = createInitialGameState(undefined, undefined, CATALOG);
  let player = gainXp(start.player, LEVEL_XP[level - 1] ?? 0);
  for (const ability of points.slice(0, level - 1)) player = raiseAbility(player, ability);
  return { ...start, player };
}

function weakest(state: GameState): string {
  const standing = (state.combat?.enemies ?? []).filter((id) => isEnemyStanding(state, id));
  const hp = (id: string) => enemyState(state, id).hp.current;
  const [first, ...rest] = standing;
  if (first === undefined) throw new Error('Nobody to attack');
  return rest.reduce((best, id) => (hp(id) < hp(best) ? id : best), first);
}

function winRate(encounterId: string, level: number, points: readonly Ability[]): number {
  const rng = createSeededRng(2026);
  const start = applyAction(
    heroAt(level, points),
    { type: 'start_combat', encounterId },
    rng,
  ).state;
  let wins = 0;
  for (let i = 0; i < FIGHTS; i += 1) {
    let state = start;
    while (isInCombat(state)) {
      state = applyAction(state, { type: 'attack', targetId: weakest(state) }, rng).state;
    }
    if (!isHeroFallen(state)) wins += 1;
  }
  return wins / FIGHTS;
}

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
