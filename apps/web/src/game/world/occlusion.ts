import type { Vec2 } from '@tiny-realms/engine';
import { PLACE_MODEL_SHAPES, toModelAxes, type PlacePlacement, type Storey } from './placeModels';

/** Points of a standing character that should be seen: heights, and offsets to its sides. */
const HEIGHTS = [0.15, 0.6, 1.1, 1.6];
const SIDES = [-0.3, 0, 0.3];

/** To the right on the screen: the camera looks from +X/+Z along the diagonal of a cube. */
const SCREEN_RIGHT: Vec2 = { x: Math.SQRT1_2, z: -Math.SQRT1_2 };
const TO_CAMERA: Vec2 = { x: 1, z: 1 };

/** Whether the ray from (x, y, z) along (dx, 1, dz) passes through the box. */
function crosses(s: Storey, x: number, y: number, z: number, dx: number, dz: number): boolean {
  // The ray climbs one unit per step, so the box's heights are the steps to look at.
  let from = Math.max(0, s.minY - y);
  let to = s.maxY - y;
  for (const [start, direction, min, max] of [
    [x, dx, s.minX, s.maxX],
    [z, dz, s.minZ, s.maxZ],
  ] as const) {
    if (Math.abs(direction) < 1e-9) {
      if (start < min || start > max) return false;
      continue;
    }
    const a = (min - start) / direction;
    const b = (max - start) / direction;
    from = Math.max(from, Math.min(a, b));
    to = Math.min(to, Math.max(a, b));
  }
  return from < to;
}

/** Whether a building stands between a character at `p` and the camera, hiding any part of it. */
export function isHiddenBy(placement: PlacePlacement, p: Vec2): boolean {
  const { storeys } = PLACE_MODEL_SHAPES[placement.model];
  if (!storeys) return false;
  const local = toModelAxes(placement, { x: p.x - placement.x, z: p.z - placement.z });
  const direction = toModelAxes(placement, TO_CAMERA);
  const right = toModelAxes(placement, SCREEN_RIGHT);
  return storeys.some((storey) =>
    SIDES.some((side) =>
      HEIGHTS.some((height) =>
        crosses(
          storey,
          local.x + right.x * side,
          height,
          local.z + right.z * side,
          direction.x,
          direction.z,
        ),
      ),
    ),
  );
}
