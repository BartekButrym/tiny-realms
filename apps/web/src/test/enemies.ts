import {
  COMPANION_ID,
  HERO_ID,
  enemyState,
  isCompanionFollowing,
  standingEnemies,
  type CombatState,
  type EncounterId,
  type EnemyId,
  type EnemyState,
  type GameState,
} from '@tiny-realms/engine';

/** The game with an enemy changed, without playing up to there. */
export function withEnemy(state: GameState, id: EnemyId, patch: Partial<EnemyState>): GameState {
  const enemy = { ...enemyState(state, id), ...patch };
  return { ...state, enemies: { ...state.enemies, [id]: enemy } };
}

/** The same with its HP: 0 for a beaten one. */
export function withEnemyHp(state: GameState, id: EnemyId, current: number): GameState {
  return withEnemy(state, id, { hp: { ...enemyState(state, id).hp, current } });
}

/** A fight as it is right after its start, for the `combat` of a state. */
export function fightWith(state: GameState, encounterId: EncounterId): CombatState {
  const enemies = standingEnemies(state, encounterId);
  const party = isCompanionFollowing(state) ? [HERO_ID, COMPANION_ID] : [HERO_ID];
  return { encounterId, round: 1, turn: HERO_ID, party, enemies };
}
