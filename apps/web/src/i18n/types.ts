import type { EnemyKind } from '@tiny-realms/engine';

/** An enemy with its own name, or null for one that is only called by its kind: "Klakmor", "Ghost". */
export type NamedEnemy = { readonly kind: EnemyKind; readonly name: string | null };

/** How many of a kind: "2 crabs". */
export type EnemyCount = { readonly kind: EnemyKind; readonly count: number };

export const totalOf = (counts: readonly EnemyCount[]): number =>
  counts.reduce((sum, { count }) => sum + count, 0);

export const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
