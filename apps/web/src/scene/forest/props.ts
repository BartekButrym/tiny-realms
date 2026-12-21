import type { CircleObstacle, Vec2 } from '@tiny-realms/engine';
import { MIN_OBSTACLE_RADIUS } from './colliders';

/**
 * Hand-placed set dressing of Forgotten Forest (GDD 2.4): the camp on the clearing (campfire,
 * bench, axe stump, signpost to the ruins) and the old ruins around the goblin. Like the
 * forest layout, this data is shared by the renderer and the collision map, so what is drawn
 * is what blocks. The ruins stand on the far sides of the site (up the screen), so they never
 * hide the goblin from the camera, and leave the path's end open.
 */
export type PropId =
  | 'campfire'
  | 'bench'
  | 'stumpAxe'
  | 'signpost'
  | 'wall'
  | 'wallBroken'
  | 'wallHalf'
  | 'wallOvergrown'
  | 'wallArch'
  | 'column'
  | 'columnShort'
  | 'floor'
  | 'bricks'
  | 'potBroken'
  | 'statueFox'
  | 'skull';

export type PropPlacement = {
  readonly prop: PropId;
  readonly x: number;
  readonly z: number;
  /** Rotation around the vertical axis, radians. */
  readonly rotation: number;
  readonly scale: number;
};

/** A blocking circle in the model's own units, before rotation and scale. */
type LocalCircle = { readonly x: number; readonly z: number; readonly radius: number };

const circle = (x: number, z: number, radius: number): LocalCircle => ({ x, z, radius });

/**
 * Blocking footprint of each prop at scale 1, measured from the GLB bounds (see
 * docs/ARCHITECTURE.md, decision 54). The engine only knows circles, so walls are rows of
 * overlapping circles. Floors and small details do not block.
 */
const FOOTPRINTS: Readonly<Record<PropId, readonly LocalCircle[]>> = {
  campfire: [circle(0, 0, 0.5)],
  bench: [circle(-0.5, 0, 0.3), circle(0, 0, 0.3), circle(0.5, 0, 0.3)],
  stumpAxe: [circle(0, 0, 0.35)],
  signpost: [circle(0, 0, 0.2)],
  // Walls are 2 x 2 units, 0.29 thick, set slightly behind their origin.
  wall: [-0.75, -0.25, 0.25, 0.75].map((x) => circle(x, -0.1, 0.3)),
  wallBroken: [-0.75, -0.25, 0.25, 0.75].map((x) => circle(x, -0.1, 0.3)),
  wallOvergrown: [-0.75, -0.25, 0.25, 0.75].map((x) => circle(x, -0.1, 0.3)),
  wallHalf: [circle(-0.25, 0.11, 0.3), circle(0.25, 0.11, 0.3)],
  // A broken arch, 4 units wide: only its two piers block; the gap can be walked through.
  wallArch: [-1.7, -1.2, 1.2, 1.7].map((x) => circle(x, -0.1, 0.3)),
  column: [circle(0, 0, 0.33)],
  columnShort: [circle(0, 0, 0.25)],
  floor: [],
  bricks: [circle(-0.1, 0, 0.6)],
  potBroken: [circle(0, 0, 0.38)],
  statueFox: [circle(0.07, -0.06, 0.75)],
  skull: [],
};

const CAMP_SCALE = 1;
const RUINS_SCALE = 0.75;
const QUARTER = Math.PI / 2;

const camp = (prop: PropId, x: number, z: number, rotation: number, scale = CAMP_SCALE) =>
  ({ prop, x, z, rotation, scale }) satisfies PropPlacement;
const ruins = (prop: PropId, x: number, z: number, rotation = 0) =>
  ({ prop, x, z, rotation, scale: RUINS_SCALE }) satisfies PropPlacement;

/** The campfire: also where its light and crackle come from. */
export const CAMPFIRE_POSITION: Vec2 = { x: 3.5, z: 4.7 };

export const PROP_PLACEMENTS: readonly PropPlacement[] = [
  camp('campfire', CAMPFIRE_POSITION.x, CAMPFIRE_POSITION.z, 0.4),
  camp('bench', 5.0, 5.4, 1.14),
  camp('stumpAxe', 5.6, 2.3, 1.1),
  // At the start of the path, pointing the way to the ruins.
  camp('signpost', 1.0, 1.6, QUARTER / 2, 0.7),

  // Floor of the old hall, around the goblin.
  ruins('floor', -8.35, -8.35),
  ruins('floor', -6.85, -8.35),
  ruins('floor', -8.35, -6.85),
  ruins('floor', -6.85, -6.85, QUARTER),
  // Back wall (far -Z side).
  ruins('wallOvergrown', -8.25, -9.6),
  ruins('wallBroken', -6.75, -9.6),
  ruins('wallHalf', -5.6, -9.6),
  // Side wall (far -X side) with a broken arch.
  ruins('wall', -9.6, -8.25, QUARTER),
  ruins('wallArch', -9.6, -6.0, QUARTER),
  ruins('column', -9.6, -9.6),
  ruins('columnShort', -8.6, -4.8),
  ruins('statueFox', -4.9, -9.2, -0.5),
  ruins('bricks', -5.9, -8.6, 0.6),
  ruins('potBroken', -8.9, -6.9),
  ruins('skull', -6.9, -8.5, 0.8),
];

/** The blocking circles of the placed props, in map units. */
export function propObstacles(placements: readonly PropPlacement[]): CircleObstacle[] {
  return placements.flatMap(({ prop, x, z, rotation, scale }) => {
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    // Three.js turns around +Y: local (lx, lz) lands at (lx·cos + lz·sin, −lx·sin + lz·cos).
    return FOOTPRINTS[prop].map((c) => ({
      x: x + (c.x * cos + c.z * sin) * scale,
      z: z + (-c.x * sin + c.z * cos) * scale,
      radius: Math.max(MIN_OBSTACLE_RADIUS, c.radius * scale),
    }));
  });
}

const PROP_OBSTACLES = propObstacles(PROP_PLACEMENTS);
const FLOORS = PROP_PLACEMENTS.filter((placement) => placement.prop === 'floor');
/** Grass would poke through the edge of a prop: keep it a little further away. */
const GROUND_COVER_MARGIN = 0.1;

/** Whether `p` lies under a placed prop, where grass and flowers would poke through. */
export function isUnderProp(p: Vec2): boolean {
  // Floor tiles are 2 x 2 units at scale 1.
  if (FLOORS.some((f) => Math.max(Math.abs(p.x - f.x), Math.abs(p.z - f.z)) <= f.scale)) {
    return true;
  }
  return PROP_OBSTACLES.some(
    (o) => Math.hypot(p.x - o.x, p.z - o.z) < o.radius + GROUND_COVER_MARGIN,
  );
}
