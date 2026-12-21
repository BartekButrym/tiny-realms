import { describe, expect, it } from 'vitest';
import { angleDifference, clampToBounds, dampAngle, dampVec2, smoothingFactor } from './smoothing';

describe('smoothingFactor', () => {
  it('is 0 for no time and approaches 1 for long frames', () => {
    expect(smoothingFactor(8, 0)).toBe(0);
    expect(smoothingFactor(8, 10)).toBeCloseTo(1);
  });

  it('is frame-rate independent', () => {
    const target = { x: 10, z: -4 };
    let at30 = { x: 0, z: 0 };
    let at120 = { x: 0, z: 0 };
    for (let i = 0; i < 15; i += 1) at30 = dampVec2(at30, target, 6, 1 / 30);
    for (let i = 0; i < 60; i += 1) at120 = dampVec2(at120, target, 6, 1 / 120);
    expect(at30.x).toBeCloseTo(at120.x, 6);
    expect(at30.z).toBeCloseTo(at120.z, 6);
  });
});

describe('dampVec2', () => {
  it('moves part of the way and never overshoots', () => {
    const next = dampVec2({ x: 0, z: 0 }, { x: 4, z: 2 }, 5, 1 / 60);
    expect(next.x).toBeGreaterThan(0);
    expect(next.x).toBeLessThan(4);
    expect(next.z / next.x).toBeCloseTo(0.5);
  });
});

describe('angles', () => {
  it('takes the shorter way round', () => {
    expect(angleDifference(Math.PI * 0.9, -Math.PI * 0.9)).toBeCloseTo(Math.PI * 0.2);
    expect(angleDifference(0, Math.PI / 2)).toBeCloseTo(Math.PI / 2);
    expect(angleDifference(Math.PI * 4, 0)).toBeCloseTo(0);
  });

  it('turns towards the target without spinning through the long side', () => {
    const next = dampAngle(Math.PI * 0.9, -Math.PI * 0.9, 10, 1 / 60);
    expect(next).toBeGreaterThan(Math.PI * 0.9);
  });

  it('keeps the angle bounded while turning round and round', () => {
    let angle = 0;
    for (let i = 0; i < 400; i += 1) {
      angle = dampAngle(angle, angle + 2, 30, 1 / 60);
      expect(Math.abs(angle)).toBeLessThanOrEqual(Math.PI);
    }
  });
});

describe('clampToBounds', () => {
  it('keeps a point inside the rectangle', () => {
    const bounds = { minX: -2, maxX: 2, minZ: -1, maxZ: 1 };
    expect(clampToBounds({ x: 5, z: -3 }, bounds)).toEqual({ x: 2, z: -1 });
    expect(clampToBounds({ x: 0.5, z: 0.5 }, bounds)).toEqual({ x: 0.5, z: 0.5 });
  });
});
