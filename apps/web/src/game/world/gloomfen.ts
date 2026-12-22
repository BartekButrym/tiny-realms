import type { BoxObstacle, CapsuleObstacle, Vec2 } from '@tiny-realms/engine';
import { distance } from '../../scene/forest/geometry';
import { createRandom, randomRange } from '../../scene/forest/random';
import type { Reed } from './mirrorLake';
import type { PlaceModelId, PlacePlacement } from './placeModels';

/**
 * Gloomfen (docs/EXPANSION.md, section 3): dark pools on both sides of the path, a small overgrown
 * graveyard, and the island where Mira is trapped. The path comes in from the
 * right of the screen; from its end one way winds up to the graveyard, one down to the island.
 */
export type Circle = { readonly center: Vec2; readonly radius: number };

/** The hero comes in from the +Z side, which is the one nearer to the camera. */
export const GRAVEYARD: Circle = { center: { x: -40.5, z: 24 }, radius: 4 };

/** Dry land in the middle of its own pool, joined to the bank by a narrow neck. */
export const ISLAND: Circle = { center: { x: -35, z: 40.5 }, radius: 1.7 };

/** From the middle of the island to the neck: to the right on the screen. */
const TO_NECK: Vec2 = { x: Math.SQRT1_2, z: -Math.SQRT1_2 };
/** Along the fallen trunk, from its roots to its crown: up the screen. */
const TO_CROWN: Vec2 = { x: -Math.SQRT1_2, z: -Math.SQRT1_2 };
const NECK_HALF_WIDTH = 0.9;
const MOAT_WIDTH = 2.3;

const onIsland = (toNeck: number, toCrown: number): Vec2 => ({
  x: ISLAND.center.x + TO_NECK.x * toNeck + TO_CROWN.x * toCrown,
  z: ISLAND.center.z + TO_NECK.z * toNeck + TO_CROWN.z * toCrown,
});

/** The outer end of the neck, and the ground in front of the trunk, for the path. */
export const ISLAND_NECK = onIsland(ISLAND.radius + MOAT_WIDTH, 0);
export const ISLAND_LANDING = onIsland(0.9, 0);

/** Where Mira waits, behind the trunk: near enough to talk to, but out of reach. */
export const MIRA_SPOT = onIsland(-0.85, 0);

/** On the neck: the mushrooms that let nobody pass, side by side across it. */
export const GUARD_SPOT = onIsland(2, 0);
export const GUARD_SIDE: Vec2 = { x: TO_CROWN.x * 0.5, z: TO_CROWN.z * 0.5 };
/** In the pool beside the neck, where they sink when they leave. */
export const GUARD_EXIT = onIsland(1.6, 2.6);
/** On the bank behind the pool, where the crown of the fallen tree comes out of the water. */
export const CROWN_SPOT = onIsland(0, 4.7);

/** On the island or on its neck, up to where the mushrooms stop the hero. */
export const isBehindGuards = (p: Vec2): boolean =>
  distance(p, ISLAND.center) < ISLAND.radius + 1.2;

/**
 * The dead tree that fell across the island. Its roots stick out over the water on one side and
 * its crown lies in it on the other, so there is no way round.
 */
export const FALLEN_TRUNK = {
  roots: onIsland(0, -1.75),
  direction: TO_CROWN,
  obstacle: {
    kind: 'capsule',
    a: onIsland(0, -1.75),
    b: onIsland(0, 1.9),
    radius: 0.3,
  } satisfies CapsuleObstacle,
} as const;

const capsule = (a: Vec2, b: Vec2, radius: number): CapsuleObstacle => ({
  kind: 'capsule',
  a,
  b,
  radius,
});

/** A pool from `a` to `b` with a smaller bay on either side, so that it does not look drawn. */
function pool(a: Vec2, b: Vec2, radius: number): CapsuleObstacle[] {
  const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const side = { x: -(b.z - a.z) / length, z: (b.x - a.x) / length };
  const bay = (from: Vec2, offset: number, size: number) => {
    const middle = { x: from.x + side.x * offset * radius, z: from.z + side.z * offset * radius };
    return capsule(middle, middle, size * radius);
  };
  return [capsule(a, b, radius), bay(a, 0.65, 0.6), bay(b, -0.55, 0.7)];
}

/** The pool around the island: a ring that stops on both sides of the neck. */
function moat(): CapsuleObstacle[] {
  const width = MOAT_WIDTH / 2;
  const ring = ISLAND.radius + width;
  const gap = Math.asin((NECK_HALF_WIDTH + width) / ring);
  const start = Math.atan2(TO_NECK.z, TO_NECK.x) + gap;
  const PARTS = 24;
  const points = Array.from({ length: PARTS + 1 }, (_, i): Vec2 => {
    const angle = start + ((Math.PI * 2 - 2 * gap) * i) / PARTS;
    return {
      x: ISLAND.center.x + Math.cos(angle) * ring,
      z: ISLAND.center.z + Math.sin(angle) * ring,
    };
  });
  return points.slice(1).map((point, i) => capsule(points[i] ?? point, point, width));
}

/**
 * The standing water of the fen, as the shapes that block the way. The surface is drawn from the
 * same shapes, so what looks like water is water.
 */
export const FEN_POOLS: readonly CapsuleObstacle[] = [
  // Along the path that leads in.
  ...pool({ x: -20.6, z: 30 }, { x: -22.4, z: 31.4 }, 1.5),
  ...pool({ x: -24.6, z: 31.4 }, { x: -26.2, z: 32.6 }, 1.4),
  ...pool({ x: -25, z: 22.4 }, { x: -27.6, z: 23 }, 1.6),
  // Between the graveyard, the island and the middle.
  ...pool({ x: -32.2, z: 25.2 }, { x: -34.6, z: 25.6 }, 1.6),
  ...pool({ x: -34.2, z: 34.9 }, { x: -36.4, z: 35 }, 1.25),
  ...pool({ x: -42.8, z: 30.6 }, { x: -42.6, z: 33.4 }, 1.6),
  // Further out.
  ...pool({ x: -30.4, z: 18.6 }, { x: -32.6, z: 19.6 }, 1.5),
  ...pool({ x: -25.2, z: 37.4 }, { x: -26.6, z: 40 }, 1.7),
  ...pool({ x: -43.2, z: 37.6 }, { x: -42, z: 40 }, 1.4),
  ...moat(),
];

function segmentDistance({ a, b }: CapsuleObstacle, p: Vec2): number {
  const x = b.x - a.x;
  const z = b.z - a.z;
  const lengthSq = x * x + z * z;
  const along = lengthSq === 0 ? 0 : ((p.x - a.x) * x + (p.z - a.z) * z) / lengthSq;
  const t = Math.min(1, Math.max(0, along));
  return Math.hypot(p.x - a.x - x * t, p.z - a.z - z * t);
}

/** A circle around all the pools, outside which `poolDistance` does not look at them. */
const FEN_AREA: Circle = { center: { x: -32, z: 30 }, radius: 24 };

/** Signed distance to the edge of the nearest pool, negative in it; Infinity far from the fen. */
export function poolDistance(p: Vec2): number {
  if (distance(p, FEN_AREA.center) > FEN_AREA.radius) return Infinity;
  let nearest = Infinity;
  for (const shape of FEN_POOLS) {
    nearest = Math.min(nearest, segmentDistance(shape, p) - shape.radius);
  }
  return nearest;
}

const QUARTER = Math.PI / 2;
const at = (model: PlaceModelId, x: number, z: number, rotation = 0): PlacePlacement => ({
  model,
  x,
  z,
  rotation,
});

/** The ruined chapel wall on the far sides of the graveyard, the posts of its gate, the candles. */
export const GLOOMFEN_PLACEMENTS: readonly PlacePlacement[] = [
  at('ruinWall', -43.2, 20.2),
  at('ruinWallBroken', -41.7, 20.2),
  at('ruinWallHalf', -40, 20.2, 0.05),
  at('ruinWallBroken', -38.2, 20.3, -0.08),
  at('ruinWall', -44.4, 21.4, QUARTER),
  at('ruinWallBroken', -44.4, 22.9, QUARTER),
  at('ruinWallHalf', -44.3, 25.4, QUARTER + 0.1),
  at('columnSquare', -44.3, 20.2),
  at('columnSquare', -41.5, 28),
  at('columnSquare', -38.2, 27.6, 0.4),
  at('candles', -40.4, 22.9, 0.5),
];

/** Where the candles burn: the light of the graveyard. */
export const GRAVEYARD_LIGHT: Vec2 = { x: -40.4, z: 23 };

export type Grave = Vec2 & {
  /** 0 faces +Z, towards the gate. */
  readonly rotation: number;
  readonly shape: 'slab' | 'cross';
  /** How far the stone has sunk to one side, radians. */
  readonly lean: number;
};

const grave = (
  shape: Grave['shape'],
  x: number,
  z: number,
  rotation: number,
  lean: number,
): Grave => ({ shape, x, z, rotation, lean });

export const GRAVES: readonly Grave[] = [
  grave('slab', -43.1, 21.6, 0.1, 0.05),
  grave('cross', -41.8, 21.5, 0.25, -0.12),
  grave('slab', -40.4, 21.7, 0, 0.03),
  grave('slab', -38.9, 21.6, -0.15, -0.09),
  grave('cross', -43, 23.8, 0.2, 0.16),
  grave('slab', -37.7, 23.5, 0.1, 0.07),
  grave('cross', -38, 25.5, -0.2, -0.05),
  grave('slab', -42.9, 26, 0.3, -0.14),
];

/** Half the width and depth of a stone's collider. The mound in front of it can be walked over. */
const STONE = { halfX: 0.36, halfZ: 0.18 };

/** Over the graves, off the path that leads in: where the ghost drifts. */
export const GHOST_SPOT: Vec2 = { x: -41.6, z: 25.4 };
/** The mound before the cross by the broken wall (`GRAVES`): the grave of the ghost. */
export const GHOST_GRAVE: Vec2 = { x: -41.6, z: 22.25 };
/** Where the ghost lost its medallion: south of the graveyard, where the long pool ends. */
export const MEDALLION_SPOT: Vec2 = { x: -40.1, z: 35.2 };

export const GRAVE_OBSTACLES: readonly BoxObstacle[] = GRAVES.map(({ x, z, rotation }) => ({
  kind: 'box',
  x,
  z,
  ...STONE,
  rotation,
}));

/** Bushes that grow over the walls and the graves (variants 0 and 2: no flowers). */
export const GRAVEYARD_BUSHES: readonly (Vec2 & {
  readonly variant: number;
  readonly scale: number;
})[] = [
  { x: -42.5, z: 20.7, variant: 0, scale: 0.5 },
  { x: -39.2, z: 20.5, variant: 2, scale: 0.7 },
  { x: -36.9, z: 20.8, variant: 0, scale: 0.6 },
  { x: -43.8, z: 24.5, variant: 2, scale: 0.75 },
  { x: -44, z: 26.8, variant: 0, scale: 0.55 },
  { x: -36.6, z: 24.6, variant: 2, scale: 0.7 },
  { x: -37.3, z: 26.7, variant: 0, scale: 0.45 },
];

/** Dry reeds in the shallows of the pools: only for the eye, as the water already blocks. */
export const FEN_REEDS: readonly Reed[] = (() => {
  const random = createRandom(10);
  return FEN_POOLS.flatMap(({ a, radius }) =>
    Array.from({ length: 7 }, () => {
      const angle = randomRange(random, 0, Math.PI * 2);
      const fromMiddle = radius - randomRange(random, 0.1, 0.45);
      return {
        x: a.x + Math.cos(angle) * fromMiddle,
        z: a.z + Math.sin(angle) * fromMiddle,
        rotationY: randomRange(random, 0, Math.PI * 2),
        scale: randomRange(random, 0.6, 1.05),
      };
    }),
  ).filter((reed) => {
    const depth = -poolDistance(reed);
    // Not in the middle of another shape of the same pool, and not in front of Mira.
    return depth > 0.05 && depth < 0.5 && distance(reed, MIRA_SPOT) > 1.6;
  });
})();
