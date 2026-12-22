import type { Combatant } from '../combat/combat';
import { ENEMY_PROFILES } from '../game/config';
import { createHitPoints, isDefeated } from '../hp/hp';
import type { EncounterCatalog, EncounterId, EnemyId, EnemyState, EnemyStates } from './types';

/** All enemies of a new adventure, by id: unhurt and holding their things. */
export function createEnemies(encounters: EncounterCatalog): EnemyStates {
  return Object.fromEntries(
    Object.values(encounters).flatMap(({ id: encounterId, enemies }) =>
      enemies.map(({ id, kind, xp, disposition, items }): [EnemyId, EnemyState] => [
        id,
        {
          kind,
          encounterId,
          xp,
          hp: createHitPoints(ENEMY_PROFILES[kind].maxHp),
          disposition,
          items,
        },
      ]),
    ),
  );
}

type WithEnemies = { readonly enemies: EnemyStates };

export function enemyState({ enemies }: WithEnemies, id: EnemyId): EnemyState {
  const enemy = enemies[id];
  if (!enemy) throw new Error(`Unknown enemy "${id}"`);
  return enemy;
}

export function isEnemyStanding(state: WithEnemies, id: EnemyId): boolean {
  return !isDefeated(enemyState(state, id).hp);
}

/** The enemies of an encounter that can still fight, in the order they act. */
export function standingEnemies({ enemies }: WithEnemies, encounterId: EncounterId): EnemyId[] {
  const members = Object.entries(enemies).filter(([, enemy]) => enemy.encounterId === encounterId);
  if (members.length === 0) throw new Error(`Unknown encounter "${encounterId}"`);
  return members.filter(([, enemy]) => !isDefeated(enemy.hp)).map(([id]) => id);
}

export function enemyCombatant(state: WithEnemies, id: EnemyId): Combatant {
  const { kind, hp } = enemyState(state, id);
  const { armorClass, attackBonus, damageModifier } = ENEMY_PROFILES[kind];
  return {
    id,
    hp,
    armorClass,
    attackModifiers: [{ source: 'attack_bonus', value: attackBonus }],
    damageModifier,
  };
}
