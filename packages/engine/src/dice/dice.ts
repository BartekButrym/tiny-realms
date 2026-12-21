import { nextRandom, type Rng } from '../rng/rng';

/** The two dice of the game: d20 for checks and attacks, d6 for damage and healing. */
export type Die = 'd20' | 'd6';

export const DIE_SIDES: Readonly<Record<Die, number>> = { d20: 20, d6: 6 };

/** Rolls one fair die with `sides` faces: an integer in [1, sides]. */
export function rollDie(sides: number, rng: Rng): number {
  if (!Number.isInteger(sides) || sides < 1) {
    throw new RangeError(`A die needs a positive integer number of sides, got ${sides}`);
  }
  return Math.floor(nextRandom(rng) * sides) + 1;
}

/** Natural d20 roll (1–20) for ability checks and attack rolls. */
export function rollD20(rng: Rng): number {
  return rollDie(DIE_SIDES.d20, rng);
}

/** Natural d6 roll (1–6) for damage and healing. */
export function rollD6(rng: Rng): number {
  return rollDie(DIE_SIDES.d6, rng);
}

/** Rolls `count` dice of the given kind and returns every face, in roll order. */
export function rollDice(count: number, die: Die, rng: Rng): number[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError(`Dice count must be a non-negative integer, got ${count}`);
  }
  return Array.from({ length: count }, () => rollDie(DIE_SIDES[die], rng));
}

/** Uniform integer in [min, max], e.g. a loot quantity. */
export function rollInRange(min: number, max: number, rng: Rng): number {
  if (!Number.isInteger(min) || !Number.isInteger(max) || min > max) {
    throw new RangeError(`Invalid range [${min}, ${max}]`);
  }
  return min + rollDie(max - min + 1, rng) - 1;
}
