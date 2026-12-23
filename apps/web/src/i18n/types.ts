import type { EnemyKind } from '@tiny-realms/engine';

/** An enemy in a fight, with a number when there are more of its kind: "Crab 2". */
export type NamedEnemy = { readonly kind: EnemyKind; readonly number: number | null };

/** How many of a kind: "2 crabs". */
export type EnemyCount = { readonly kind: EnemyKind; readonly count: number };

export const totalOf = (counts: readonly EnemyCount[]): number =>
  counts.reduce((sum, { count }) => sum + count, 0);

export const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
