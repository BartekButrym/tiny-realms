import {
  COMPANION_ID,
  ENCOUNTERS,
  HERO_ID,
  type EnemyId,
  type EnemyKind,
} from '@tiny-realms/engine';
import { texts } from '../../i18n/texts';
import type { EnemyCount, NamedEnemy } from '../../i18n/types';

/** Every enemy with its number, when there are more of its kind in the fight. */
const ENEMIES: ReadonlyMap<EnemyId, NamedEnemy> = new Map(
  Object.values(ENCOUNTERS).flatMap(({ enemies }) =>
    enemies.map(({ id, kind }): [EnemyId, NamedEnemy] => {
      const alike = enemies.filter((enemy) => enemy.kind === kind);
      const number = alike.length === 1 ? null : alike.findIndex((enemy) => enemy.id === id) + 1;
      return [id, { kind, number }];
    }),
  ),
);

export function enemyInfo(id: EnemyId): NamedEnemy {
  const enemy = ENEMIES.get(id);
  if (!enemy) throw new Error(`Enemy "${id}" has no name`);
  return enemy;
}

/** Whether an id in a fight is that of an enemy, and not of the hero or of Mira. */
export const isEnemyId = (id: string): boolean => ENEMIES.has(id);

/** Anybody in a fight, as on a card: "You", "Mira", "Goblin", "Crab 2". */
export function fighterName(id: string): string {
  const { labels, enemies } = texts();
  if (id === HERO_ID) return labels.you;
  if (id === COMPANION_ID) return labels.mira;
  return enemies.name(enemyInfo(id));
}

/** How many of each kind there are, for "2 crabs", "a skull and 2 bats". */
export function countKinds(ids: readonly EnemyId[]): readonly EnemyCount[] {
  const counts = new Map<EnemyKind, number>();
  for (const id of ids) {
    const { kind } = enemyInfo(id);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  return [...counts].map(([kind, count]) => ({ kind, count }));
}
