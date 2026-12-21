export type Vec2 = { readonly x: number; readonly z: number };

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Hermite smoothstep between `edge0` and `edge1`. */
export function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function distanceToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const abx = b.x - a.x;
  const abz = b.z - a.z;
  const lengthSq = abx * abx + abz * abz;
  const t = lengthSq === 0 ? 0 : clamp01(((p.x - a.x) * abx + (p.z - a.z) * abz) / lengthSq);
  return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t));
}

export function distanceToPolyline(p: Vec2, points: readonly Vec2[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b) best = Math.min(best, distanceToSegment(p, a, b));
  }
  return best;
}

/** Samples a centripetal-free (uniform) Catmull-Rom spline through `controls`. */
export function sampleCatmullRom(controls: readonly Vec2[], samplesPerSegment: number): Vec2[] {
  if (controls.length < 2) return [...controls];
  const at = (i: number): Vec2 => {
    const index = Math.min(controls.length - 1, Math.max(0, i));
    const point = controls[index];
    if (!point) throw new Error(`Missing control point ${index}`);
    return point;
  };
  const result: Vec2[] = [];
  for (let i = 0; i < controls.length - 1; i += 1) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    for (let s = 0; s < samplesPerSegment; s += 1) {
      const t = s / samplesPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      const blend = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      result.push({ x: blend(p0.x, p1.x, p2.x, p3.x), z: blend(p0.z, p1.z, p2.z, p3.z) });
    }
  }
  result.push(at(controls.length - 1));
  return result;
}
