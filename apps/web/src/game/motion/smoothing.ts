import type { Bounds, Vec2 } from '@tiny-realms/engine';

/**
 * Frame-rate independent exponential smoothing factor: how far to move towards a target
 * this frame. `sharpness` is in 1/s; higher follows more tightly.
 */
export function smoothingFactor(sharpness: number, deltaSeconds: number): number {
  return 1 - Math.exp(-sharpness * Math.max(0, deltaSeconds));
}

export function dampVec2(
  current: Vec2,
  target: Vec2,
  sharpness: number,
  deltaSeconds: number,
): Vec2 {
  const t = smoothingFactor(sharpness, deltaSeconds);
  return { x: current.x + (target.x - current.x) * t, z: current.z + (target.z - current.z) * t };
}

/** Smallest signed angle from `from` to `to`, in (-PI, PI]. */
export function angleDifference(from: number, to: number): number {
  const twoPi = Math.PI * 2;
  let diff = (to - from) % twoPi;
  if (diff <= -Math.PI) diff += twoPi;
  if (diff > Math.PI) diff -= twoPi;
  return diff;
}

/**
 * Turns `current` towards `target` along the shorter way round. The result is kept in
 * (-PI, PI], so the angle does not grow without bound as the hero keeps turning.
 */
export function dampAngle(
  current: number,
  target: number,
  sharpness: number,
  deltaSeconds: number,
): number {
  const next =
    current + angleDifference(current, target) * smoothingFactor(sharpness, deltaSeconds);
  return angleDifference(0, next);
}

export function clampToBounds(p: Vec2, bounds: Bounds): Vec2 {
  return {
    x: Math.min(bounds.maxX, Math.max(bounds.minX, p.x)),
    z: Math.min(bounds.maxZ, Math.max(bounds.minZ, p.z)),
  };
}
