import { companionAtLevel } from '../../companion/companion';
import { enemyState, isEnemyStanding } from '../../enemy/enemies';
import { applyAction } from '../../game/applyAction';
import { isActionAllowed } from '../../game/availability';
import { LEVEL_XP } from '../../game/config';
import { createInitialGameState, isHeroFallen, isInCombat } from '../../game/state';
import type { GameAction, GameState } from '../../game/types';
import { gainXp, raiseAbility } from '../../progression/progression';
import { createSeededRng } from '../../rng/rng';
import type { Ability } from '../../stats/stats';

/**
 * Whole fights played by the rules, for the balance tests: a rested hero without potions, who always
 * strikes the weakest enemy and never flees.
 */
export const FIGHTS = 10_000;

/** The expected hero puts the ability points into Strength and Dexterity in turn. */
export const FIGHTER: readonly Ability[] = ['strength', 'dexterity', 'strength', 'dexterity'];
/** This one puts none of them into fighting. */
export const TALKER: readonly Ability[] = ['charisma', 'charisma', 'charisma', 'charisma'];

/** What Mira does with her turn. */
export type MiraPlays = (state: GameState) => GameAction;

const strikeWeakest = (state: GameState): GameAction => {
  const standing = (state.combat?.enemies ?? []).filter((id) => isEnemyStanding(state, id));
  const hp = (id: string) => enemyState(state, id).hp.current;
  const [first, ...rest] = standing;
  if (first === undefined) throw new Error('Nobody to attack');
  const targetId = rest.reduce((best, id) => (hp(id) < hp(best) ? id : best), first);
  return { type: 'attack', targetId };
};

/** She heals a hero who is down to half of the HP, and strikes otherwise. */
export const healsAndStrikes: MiraPlays = (state) => {
  const { current, max } = state.player.hp;
  const heal: GameAction = { type: 'companion_heal' };
  return current * 2 <= max && isActionAllowed(state, heal) ? heal : strikeWeakest(state);
};

/** The same, but she stands guard instead of striking. */
export const healsAndGuards: MiraPlays = (state) => {
  const action = healsAndStrikes(state);
  return action.type === 'attack' ? { type: 'companion_guard' } : action;
};

function heroAt(level: number, points: readonly Ability[], withMira: boolean): GameState {
  const start = createInitialGameState();
  let player = gainXp(start.player, LEVEL_XP[level - 1] ?? 0);
  for (const ability of points.slice(0, level - 1)) player = raiseAbility(player, ability);
  const companion = companionAtLevel(start.companion, level);
  return {
    ...start,
    player,
    companion: withMira ? { ...companion, status: 'following' } : companion,
  };
}

/** The part of the fights that the hero wins, alone or with Mira. */
export function winRate(
  encounterId: string,
  level: number,
  points: readonly Ability[],
  mira: MiraPlays | null = null,
): number {
  const rng = createSeededRng(2026);
  const start = applyAction(
    heroAt(level, points, mira !== null),
    { type: 'start_combat', encounterId },
    rng,
  ).state;
  let wins = 0;
  for (let i = 0; i < FIGHTS; i += 1) {
    let state = start;
    while (isInCombat(state)) {
      const isMirasTurn = mira !== null && state.combat?.turn === 'mira';
      state = applyAction(state, isMirasTurn ? mira(state) : strikeWeakest(state), rng).state;
    }
    if (!isHeroFallen(state)) wins += 1;
  }
  return wins / FIGHTS;
}
