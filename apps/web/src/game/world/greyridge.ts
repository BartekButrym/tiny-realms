import type { CapsuleObstacle, CircleObstacle, Vec2 } from '@tiny-realms/engine';
import { distance, sampleCatmullRom } from '../../scene/forest/geometry';
import { createRandom, randomInt, randomRange } from '../../scene/forest/random';
import type { PlaceModelId, PlacePlacement } from './placeModels';
import { getRegion } from './regions';

/**
 * Greyridge (docs/EXPANSION.md, section 3): a canyon that leads from the bridge to a mine without
 * a roof, and an arena at the end of it. The free ground is described by a few shapes; the walls,
 * the floor, the light and the collisions all follow from them.
 */
const CENTER = getRegion('greyridge').center;

/** Where the canyon opens, on the path from the bridge, and the way out of it. */
const MOUTH: Vec2 = { x: -19.6, z: -33.9 };
const OUT: Vec2 = { x: 0.73, z: 0.68 };
/** Where the canyon ends and the mine begins. */
const MINE_GATE: Vec2 = { x: -29.4, z: -38.7 };

/** Where the cyclops of the last quest is, and the shaft it came out of. */
export const ARENA = { center: { x: -41, z: -46.4 }, radius: 4.8 } as const;
/** A side chamber for the miners' things. */
const STORE = { center: { x: -32.4, z: -42.8 }, radius: 2.1 } as const;

const CANYON_HALF_WIDTH = 2.2;
const MINE_HALF_WIDTH = 1.75;

/** The middle of the canyon: the end of the path from the camp (paths.ts). */
const CANYON_LINE = sampleCatmullRom([MOUTH, { x: -22, z: -36 }, MINE_GATE], 4);
/** The middle of the mine's passage, where the rails lie. */
export const MINE_LINE: readonly Vec2[] = sampleCatmullRom(
  [MINE_GATE, CENTER, { x: -37.6, z: -40.8 }, { x: -39.8, z: -43 }, ARENA.center],
  8,
);
/** The part of it that starts where the path from the camp ends. */
export const MINE_PATH: readonly Vec2[] = MINE_LINE.slice(8);

const along = (line: readonly Vec2[], radius: number): CapsuleObstacle[] =>
  line.slice(1).map((b, i) => ({ kind: 'capsule', a: line[i] ?? b, b, radius }));
const round = ({ center, radius }: { center: Vec2; radius: number }): CapsuleObstacle => ({
  kind: 'capsule',
  a: center,
  b: center,
  radius,
});

const MINE_SPACE = [...along(MINE_LINE, MINE_HALF_WIDTH), round(ARENA), round(STORE)];
const RIDGE_SPACE = [...along(CANYON_LINE, CANYON_HALF_WIDTH), ...MINE_SPACE];

/** Further away than this nothing here matters. */
const AREA = { center: { x: -34, z: -41 }, radius: 24 };

function spaceDistance(space: readonly CapsuleObstacle[], p: Vec2): number {
  if (distance(p, AREA.center) > AREA.radius) return Infinity;
  let nearest = Infinity;
  for (const { a, b, radius } of space) {
    const x = b.x - a.x;
    const z = b.z - a.z;
    const lengthSq = x * x + z * z;
    const share = lengthSq === 0 ? 0 : ((p.x - a.x) * x + (p.z - a.z) * z) / lengthSq;
    const t = Math.min(1, Math.max(0, share));
    nearest = Math.min(nearest, Math.hypot(p.x - a.x - x * t, p.z - a.z - z * t) - radius);
  }
  return nearest;
}

/** Signed distance to the edge of the canyon and the mine, negative inside them. */
export const ridgeSpaceDistance = (p: Vec2): number => spaceDistance(RIDGE_SPACE, p);
/** The same for the mine alone. */
export const mineDistance = (p: Vec2): number => spaceDistance(MINE_SPACE, p);

/** Up the screen, along the ground. */
const UP: Vec2 = { x: -Math.SQRT1_2, z: -Math.SQRT1_2 };
/** How far up something of height 1 hides the ground behind it: the camera looks down at 35°. */
const HIDDEN_PER_HEIGHT = Math.SQRT2;
/** The walls may cover the hero's feet, but not more. */
const HIDDEN_FEET = 0.5;
const TALLEST = 5;

/** How high something at `p` may be without hiding a hero in the canyon or the mine. */
export function allowedHeight(p: Vec2): number {
  for (let s = 0; s < TALLEST * HIDDEN_PER_HEIGHT; s += 0.25) {
    if (ridgeSpaceDistance({ x: p.x + UP.x * s, z: p.z + UP.z * s }) < 0) {
      return s / HIDDEN_PER_HEIGHT + HIDDEN_FEET;
    }
  }
  return TALLEST;
}

const WALL_RADIUS = 0.95;
const WALL_STEP = 0.55;

type EdgePoint = { readonly edge: Vec2; readonly normal: Vec2 };

/** Points all along the edge of the free ground, except where the canyon opens to the path. */
const EDGE: readonly EdgePoint[] = RIDGE_SPACE.flatMap(({ a, b, radius }) => {
  const heading = Math.atan2(b.z - a.z, b.x - a.x);
  const length = distance(a, b);
  const arc = Math.max(8, Math.ceil((Math.PI * radius) / WALL_STEP));
  const sides = Math.max(1, Math.ceil(length / WALL_STEP));
  const result: EdgePoint[] = [];
  const add = (from: Vec2, angle: number) => {
    const normal = { x: Math.cos(angle), z: Math.sin(angle) };
    result.push({
      edge: { x: from.x + normal.x * radius, z: from.z + normal.z * radius },
      normal,
    });
  };
  for (let i = 0; i < arc; i += 1) {
    const angle = heading - Math.PI / 2 + (i / arc) * Math.PI;
    add(b, angle);
    add(a, angle + Math.PI);
  }
  for (let i = 0; i < sides; i += 1) {
    const from = {
      x: a.x + ((b.x - a.x) * i) / sides,
      z: a.z + ((b.z - a.z) * i) / sides,
    };
    add(from, heading - Math.PI / 2);
    add(from, heading + Math.PI / 2);
  }
  return result;
}).filter(({ edge }) => {
  const isOpening = (edge.x - MOUTH.x) * OUT.x + (edge.z - MOUTH.z) * OUT.z > 0;
  return !isOpening && ridgeSpaceDistance(edge) > -0.02;
});

const outwards = ({ edge, normal }: EdgePoint, by: number): Vec2 => ({
  x: edge.x + normal.x * by,
  z: edge.z + normal.z * by,
});

/**
 * The walls as overlapping circles without a gap. The rocks drawn on them are irregular, so they
 * cannot be trusted to keep the hero in.
 */
export const RIDGE_WALLS: readonly CircleObstacle[] = EDGE.map((point) => ({
  ...outwards(point, WALL_RADIUS),
  radius: WALL_RADIUS,
})).filter((wall) => ridgeSpaceDistance(wall) > WALL_RADIUS - 0.12);

export type RidgeRock = Vec2 & {
  readonly variant: number;
  readonly rotationY: number;
  readonly scale: number;
};

/** Rock_1 to Rock_5 of the nature pack at scale 1: how far they reach, and how high. */
export const ROCK_SIZES = [
  { radius: 0.6, height: 0.97 },
  { radius: 0.79, height: 1 },
  { radius: 0.57, height: 1.18 },
  { radius: 0.57, height: 1.94 },
  { radius: 0.97, height: 1.59 },
] as const;
/** The ones broad enough for a wall. */
const WALL_VARIANTS = [1, 4, 4, 3] as const;
/** Rocks closer than this to another one of the same row are left out. */
const ROCK_SPACING = 1.05;
const MIN_ROCK_SCALE = 0.7;

/**
 * The rock walls. On the far side of the free ground, up the screen, they are as high as cliffs;
 * on the near side they stay below the hero's knees, as the camera has to look over them. Behind
 * them stand the mountains.
 */
export const RIDGE_ROCKS: readonly RidgeRock[] = (() => {
  const random = createRandom(10);
  const rocks: RidgeRock[] = [];
  const stand = (p: Vec2, wanted: number): RidgeRock | null => {
    const variant = WALL_VARIANTS[randomInt(random, WALL_VARIANTS.length)] ?? 4;
    const size = ROCK_SIZES[variant];
    const scale = Math.min(
      wanted,
      allowedHeight(p) / size.height,
      ridgeSpaceDistance(p) / (size.radius * 0.85),
    );
    const rotationY = randomRange(random, 0, Math.PI * 2);
    return scale < MIN_ROCK_SCALE ? null : { ...p, variant, rotationY, scale };
  };

  for (const point of EDGE) {
    // The far rocks are larger, so they have to stand further back.
    const isFar = allowedHeight(outwards(point, 1.6)) > 3;
    const p = outwards(point, isFar ? 1.55 : 0.9);
    if (rocks.some((rock) => distance(rock, p) < ROCK_SPACING)) continue;
    const rock = stand(p, isFar ? randomRange(random, 1.8, 2.4) : randomRange(random, 1, 1.35));
    if (rock) rocks.push(rock);
  }

  const SPACING = 2.3;
  for (let x = AREA.center.x - 16; x <= AREA.center.x + 13; x += SPACING) {
    for (let z = AREA.center.z - 16; z <= AREA.center.z + 10; z += SPACING) {
      const p = {
        x: x + randomRange(random, -0.7, 0.7),
        z: z + randomRange(random, -0.7, 0.7),
      };
      const fromSpace = ridgeSpaceDistance(p);
      if (fromSpace < 2.6 || fromSpace > 7.5) continue;
      // Open ground around the mouth of the canyon.
      if (distance(p, MOUTH) < 6) continue;
      const rock = stand(p, randomRange(random, 2, 3));
      if (rock) rocks.push(rock);
    }
  }
  return rocks;
})();

const facing = (direction: Vec2) => Math.atan2(direction.x, direction.z);

/** A timber frame across the passage, at a point of its middle line. */
function support(index: number): PlacePlacement {
  const p = MINE_LINE[index] ?? CENTER;
  const before = MINE_LINE[index - 1] ?? p;
  const after = MINE_LINE[index + 1] ?? p;
  return {
    model: 'timberSupport',
    x: p.x,
    z: p.z,
    rotation: facing({ x: after.x - before.x, z: after.z - before.z }),
  };
}

/** A direction on the map; 0 degrees is up the screen, and they go clockwise on it. */
function screenDirection(degrees: number): Vec2 {
  const angle = (degrees * Math.PI) / 180;
  return {
    x: UP.x * Math.cos(angle) - UP.z * Math.sin(angle),
    z: UP.z * Math.cos(angle) + UP.x * Math.sin(angle),
  };
}

/** Something on the edge of a round space, facing its middle. */
function aroundEdge(
  model: PlaceModelId,
  { center }: { readonly center: Vec2 },
  degrees: number,
  fromCenter: number,
): PlacePlacement {
  const direction = screenDirection(degrees);
  return {
    model,
    x: center.x + direction.x * fromCenter,
    z: center.z + direction.z * fromCenter,
    rotation: facing({ x: -direction.x, z: -direction.z }),
  };
}

const inArena = (degrees: number, fromCenter: number): Vec2 => {
  const direction = screenDirection(degrees);
  return {
    x: ARENA.center.x + direction.x * fromCenter,
    z: ARENA.center.z + direction.z * fromCenter,
  };
};

/** The frame of the old shaft, between two torches at the back of the arena. */
const SHAFT_DEGREES = 30;
export const SHAFT_FRAME = aroundEdge('timberSupport', ARENA, SHAFT_DEGREES, 4.5);
/** The ground before it, and where the monsters go down into it. */
export const SHAFT_SPOT = inArena(SHAFT_DEGREES, 3.7);
export const SHAFT_EXIT = inArena(SHAFT_DEGREES, 4.4);
/** The cyclops, up the screen from the end of the rails. */
export const CYCLOPS_SPOT = inArena(-30, 2.2);
/** So far beside and before the cyclops, as the camera sees it. */
export const besideCyclops = (right: number, down: number): Vec2 => ({
  x: Math.SQRT1_2 * (right + down),
  z: Math.SQRT1_2 * (down - right),
});

export const GREYRIDGE_PLACEMENTS: readonly PlacePlacement[] = [
  support(1),
  support(12),
  support(22),
  // Heaps of broken stone behind the arena and the side chamber.
  aroundEdge('rubbleLarge', ARENA, 0, 6.3),
  aroundEdge('rubbleLarge', ARENA, 68, 6.3),
  aroundEdge('rubbleLarge', ARENA, -68, 6.3),
  // The side chamber.
  aroundEdge('mineCrates', STORE, 15, 1.35),
  aroundEdge('mineBarrels', STORE, 95, 1.45),
  aroundEdge('mineCart', STORE, -75, 1.2),
  SHAFT_FRAME,
  // The arena; its middle is left free for the fight.
  aroundEdge('mineBarrels', ARENA, 100, 4.25),
  aroundEdge('mineCart', ARENA, -100, 3.95),
  aroundEdge('mineTorch', ARENA, 0, 4.5),
  aroundEdge('mineTorch', ARENA, 60, 4.5),
  aroundEdge('mineTorch', ARENA, -60, 4.5),
  aroundEdge('mineTorch', ARENA, 135, 4.5),
  // Beside the gate, and where the side chamber opens.
  { model: 'mineTorch', x: -28.3, z: -40, rotation: 0 },
  { model: 'mineTorch', x: -27.7, z: -36.5, rotation: 0 },
  aroundEdge('mineTorch', STORE, 55, 1.8),
];

/** The torch at the head of the arena lights all of it. */
export const ARENA_LIGHT: Vec2 = { x: ARENA.center.x + UP.x * 2.2, z: ARENA.center.z + UP.z * 2.2 };
