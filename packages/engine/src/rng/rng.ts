/**
 * Source of randomness injected into every rule that rolls dice. Returns a float uniformly
 * distributed in [0, 1), like `Math.random`. Rules never call `Math.random` themselves, so the
 * same RNG sequence always gives the same result.
 */
export type Rng = () => number;

/** Reads the next value from `rng` and rejects values outside [0, 1). */
export function nextRandom(rng: Rng): number {
  const value = rng();
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError(`RNG returned ${value}; expected a number in [0, 1)`);
  }
  return value;
}

/**
 * Deterministic pseudo-random generator (mulberry32). The same seed always produces the same
 * sequence, which makes whole play-throughs reproducible.
 */
export function createSeededRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * RNG that returns the given values in order and throws when they run out. For tests and
 * scripted scenarios; see `rngForRolls` to script die faces instead of raw floats.
 */
export function createScriptedRng(values: readonly number[]): Rng {
  let index = 0;
  return () => {
    const value = values[index];
    if (value === undefined) {
      throw new Error(`Scripted RNG exhausted after ${values.length} values`);
    }
    index += 1;
    return value;
  };
}

/** A die face to script: `{ sides: 20, value: 17 }` means "the next d20 shows 17". */
export type ScriptedRoll = { readonly sides: number; readonly value: number };

/**
 * RNG that makes the next dice rolls show exactly the given faces, in order. The value fed to
 * the die is the middle of the face's interval, so it is robust to rounding.
 */
export function rngForRolls(rolls: readonly ScriptedRoll[]): Rng {
  return createScriptedRng(
    rolls.map(({ sides, value }) => {
      if (!Number.isInteger(value) || value < 1 || value > sides) {
        throw new RangeError(`Cannot script a d${sides} to show ${value}`);
      }
      return (value - 0.5) / sides;
    }),
  );
}
