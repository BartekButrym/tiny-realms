import { useEffect, useMemo } from 'react';
import { BoxGeometry, type BufferGeometry } from 'three';
import type { Vec2 } from '@tiny-realms/engine';
import { ARENA, MINE_LINE } from '../../game/world/greyridge';
import { distance } from '../forest/geometry';
import { joined, painted } from './simpleGeometry';

const IRON = '#70757c';
const WOOD = '#4e3826';
/** Half of the distance between the rails. */
const GAUGE = 0.36;
const SLEEPER_SPACING = 0.62;
/** The rails end a few steps into the arena. */
const END = ARENA.radius - 1.4;

/** A bar of the given cross-section from `a` to `b`, lying at `height`. */
function bar(a: Vec2, b: Vec2, width: number, thickness: number, height: number): BufferGeometry {
  // Slightly too long, so that there is no gap on the outside of a bend.
  return new BoxGeometry(width, thickness, distance(a, b) + 0.03)
    .rotateY(Math.atan2(b.x - a.x, b.z - a.z))
    .translate((a.x + b.x) / 2, height, (a.z + b.z) / 2);
}

function createRails(): BufferGeometry {
  const line = MINE_LINE.filter((p) => distance(p, ARENA.center) > END);
  const parts: BufferGeometry[] = [];
  /** Every point of the line with the direction to its side. */
  const sides = line.map((p, i): Vec2 => {
    const before = line[i - 1] ?? p;
    const after = line[i + 1] ?? p;
    const length = distance(before, after);
    return { x: (after.z - before.z) / length, z: -(after.x - before.x) / length };
  });
  const beside = (i: number, offset: number): Vec2 => ({
    x: (line[i]?.x ?? 0) + (sides[i]?.x ?? 0) * offset,
    z: (line[i]?.z ?? 0) + (sides[i]?.z ?? 0) * offset,
  });
  let untilSleeper = 0;
  for (let i = 1; i < line.length; i += 1) {
    for (const offset of [-GAUGE, GAUGE]) {
      parts.push(painted(bar(beside(i - 1, offset), beside(i, offset), 0.06, 0.06, 0.09), IRON));
    }
    const length = distance(beside(i - 1, 0), beside(i, 0));
    for (; untilSleeper < length; untilSleeper += SLEEPER_SPACING) {
      const t = untilSleeper / length;
      const at = (offset: number): Vec2 => {
        const a = beside(i - 1, offset);
        const b = beside(i, offset);
        return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
      };
      parts.push(painted(bar(at(-0.58), at(0.58), 0.17, 0.07, 0.035), WOOD, 0.85 + (i % 3) * 0.1));
    }
    untilSleeper -= length;
  }
  return joined(parts);
}

/** PLACEHOLDER: the only rails in the packs are in a Blender file (docs/PROGRESS.md). */
export function MineRails() {
  const geometry = useMemo(createRails, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh name="mine-rails" geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={1} metalness={0} />
    </mesh>
  );
}
