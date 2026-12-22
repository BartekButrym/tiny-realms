/** Current and maximum hit points. `current` always stays within [0, max]. */
export type HitPoints = { readonly current: number; readonly max: number };

function assertAmount(amount: number, what: string): void {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new RangeError(`${what} must be a non-negative integer, got ${amount}`);
  }
}

/** Full health with the given maximum. */
export function createHitPoints(max: number): HitPoints {
  if (!Number.isInteger(max) || max < 1) {
    throw new RangeError(`Maximum HP must be a positive integer, got ${max}`);
  }
  return { current: max, max };
}

/** Lowers HP by `amount`, never below 0. */
export function applyDamage(hp: HitPoints, amount: number): HitPoints {
  assertAmount(amount, 'Damage');
  return { ...hp, current: Math.max(0, hp.current - amount) };
}

/** Raises HP by `amount`, never above the maximum. A defeated character cannot be healed. */
export function heal(hp: HitPoints, amount: number): HitPoints {
  assertAmount(amount, 'Healing');
  if (isDefeated(hp)) return hp;
  return { ...hp, current: Math.min(hp.max, hp.current + amount) };
}

/** A higher maximum, with the same gain in current HP. A defeated character stays defeated. */
export function raiseMaxHitPoints(hp: HitPoints, max: number): HitPoints {
  assertAmount(max - hp.max, 'Gained maximum HP');
  return { current: isDefeated(hp) ? hp.current : hp.current + max - hp.max, max };
}

/** A character at 0 HP is defeated. */
export function isDefeated(hp: HitPoints): boolean {
  return hp.current <= 0;
}

/** Whether healing would have any effect. */
export function isWounded(hp: HitPoints): boolean {
  return !isDefeated(hp) && hp.current < hp.max;
}
