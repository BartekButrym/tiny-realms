export type DamageResult = {
  /** Every d6 rolled: one, or two on a critical hit. */
  readonly rolls: readonly number[];
  readonly modifier: number;
  /** Sum of the dice plus the modifier, at least 1. */
  readonly total: number;
};

/** Pure damage resolution: dice plus modifier, never less than 1 on a hit. */
export function resolveDamage(rolls: readonly number[], modifier: number): DamageResult {
  for (const roll of rolls) {
    if (!Number.isInteger(roll) || roll < 1 || roll > 6) {
      throw new RangeError(`A d6 roll must be 1–6, got ${roll}`);
    }
  }
  const dice = rolls.reduce((sum, roll) => sum + roll, 0);
  return { rolls: [...rolls], modifier, total: Math.max(1, dice + modifier) };
}
