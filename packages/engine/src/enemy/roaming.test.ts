import { describe, expect, it } from 'vitest';
import { PATROL_PAUSE_SECONDS, patrolPosition, type PatrolRoute } from './roaming';

const route: PatrolRoute = [
  { x: 0, z: 0 },
  { x: 2, z: 0 },
  { x: 2, z: 2 },
];

describe('patrolPosition', () => {
  // 4 units at speed 1: 4 s each way, with a pause at both ends.
  const at = (seconds: number) => patrolPosition(route, 1, seconds);

  it('walks there, waits, walks back and waits', () => {
    expect(at(0)).toEqual({ x: 0, z: 0 });
    expect(at(1)).toEqual({ x: 1, z: 0 });
    expect(at(3)).toEqual({ x: 2, z: 1 });
    expect(at(4 + PATROL_PAUSE_SECONDS / 2)).toEqual({ x: 2, z: 2 });
    expect(at(4 + PATROL_PAUSE_SECONDS + 1)).toEqual({ x: 2, z: 1 });
    expect(at(8 + PATROL_PAUSE_SECONDS * 1.5)).toEqual({ x: 0, z: 0 });
    expect(at(8 + PATROL_PAUSE_SECONDS * 2 + 1).x).toBeCloseTo(1);
  });

  it('never jumps', () => {
    for (let t = 0; t < 30; t += 0.1) {
      const [a, b] = [at(t), at(t + 0.1)];
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.11);
    }
  });

  it('stands still on a route of one point', () => {
    expect(patrolPosition([{ x: 3, z: 4 }], 1, 99)).toEqual({ x: 3, z: 4 });
  });
});
