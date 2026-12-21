import { rollD20 } from '../dice/dice';
import type { Rng } from '../rng/rng';
import {
  abilityModifier,
  nonZeroModifiers,
  sumModifiers,
  type Ability,
  type Modifier,
  type Stats,
} from '../stats/stats';

/**
 * Outcome of a d20 roll against a target number (DC or AC). A natural 20 always succeeds
 * and a natural 1 always fails, whatever the modifiers (GDD 4.2).
 */
export type CheckOutcome = 'critical_success' | 'success' | 'failure' | 'critical_failure';

export const MIN_DIFFICULTY_CLASS = 1;
export const MAX_DIFFICULTY_CLASS = 30;

/** Named difficulty classes; a Game Master may only propose one of these values. */
export const DIFFICULTY = {
  easy: 10,
  medium: 12,
  hard: 15,
  veryHard: 18,
} as const;

/** Everything the UI needs to show a d20 roll: die face, modifiers, total and the target. */
export type D20Result = {
  readonly natural: number;
  readonly modifiers: readonly Modifier[];
  readonly modifierTotal: number;
  readonly total: number;
  /** The number to reach: a DC for checks, an AC for attacks. */
  readonly target: number;
  readonly outcome: CheckOutcome;
  readonly success: boolean;
};

export type AbilityCheckResult = D20Result & { readonly ability: Ability };

function assertNatural(natural: number): void {
  if (!Number.isInteger(natural) || natural < 1 || natural > 20) {
    throw new RangeError(`A natural d20 roll must be 1–20, got ${natural}`);
  }
}

/** True for an integer DC within [1, 30]. */
export function isValidDifficultyClass(difficultyClass: number): boolean {
  return (
    Number.isInteger(difficultyClass) &&
    difficultyClass >= MIN_DIFFICULTY_CLASS &&
    difficultyClass <= MAX_DIFFICULTY_CLASS
  );
}

/**
 * Pure resolution of a d20 roll: `total = natural + modifiers`, success when
 * `total >= target`, except natural 20 (critical success) and natural 1 (critical failure).
 */
export function resolveD20(
  natural: number,
  modifiers: readonly Modifier[],
  target: number,
): D20Result {
  assertNatural(natural);
  const shown = nonZeroModifiers(modifiers);
  const modifierTotal = sumModifiers(shown);
  const total = natural + modifierTotal;
  let outcome: CheckOutcome;
  if (natural === 20) outcome = 'critical_success';
  else if (natural === 1) outcome = 'critical_failure';
  else outcome = total >= target ? 'success' : 'failure';
  return {
    natural,
    modifiers: shown,
    modifierTotal,
    total,
    target,
    outcome,
    success: outcome === 'critical_success' || outcome === 'success',
  };
}

/** Pure resolution of an ability check against a DC, given the natural d20 roll. */
export function resolveAbilityCheck(
  natural: number,
  stats: Stats,
  ability: Ability,
  difficultyClass: number,
  extraModifiers: readonly Modifier[] = [],
): AbilityCheckResult {
  if (!isValidDifficultyClass(difficultyClass)) {
    throw new RangeError(`Invalid difficulty class ${difficultyClass}`);
  }
  const modifiers = [abilityModifier(stats, ability), ...extraModifiers];
  return { ability, ...resolveD20(natural, modifiers, difficultyClass) };
}

/** Rolls a d20 and resolves an ability check against a DC. */
export function rollAbilityCheck(
  rng: Rng,
  stats: Stats,
  ability: Ability,
  difficultyClass: number,
  extraModifiers: readonly Modifier[] = [],
): AbilityCheckResult {
  return resolveAbilityCheck(rollD20(rng), stats, ability, difficultyClass, extraModifiers);
}
