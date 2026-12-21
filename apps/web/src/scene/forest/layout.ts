import { createRandom, randomInt, randomRange } from './random';
import {
  clamp01,
  distance,
  distanceToPolyline,
  sampleCatmullRom,
  smoothstep,
  type Vec2,
} from './geometry';

/**
 * Visual layout of Forgotten Forest (Stage 1). One world unit = one logical grid tile.
 * The playable map is 24 x 24 tiles centred on the origin; the forest extends beyond it
 * so the map edges never show empty ground.
 *
 * The fixed isometric camera looks from +X/+Z, so -X/-Z is "up" on screen: the clearing
 * sits near the camera and the path leads up towards the future ruins.
 */
export const PLAYABLE_HALF_SIZE = 12;
export const FOREST_HALF_SIZE = 20;
/** Area the camera can show around the playable map; vegetation beyond it is backdrop only. */
export const FOREST_CORE_HALF_SIZE = PLAYABLE_HALF_SIZE + 3;

export const CLEARING = { center: { x: 3, z: 3 }, radius: 4.6 } as const;
export const RUINS_SITE = { center: { x: -7, z: -7 }, radius: 3.4 } as const;
export const PATH_HALF_WIDTH = 0.75;

const PATH_CONTROLS: readonly Vec2[] = [
  { x: 2.2, z: 1.8 },
  { x: 0.2, z: -0.4 },
  { x: -1.6, z: -2.4 },
  { x: -2.4, z: -4.6 },
  { x: -4.4, z: -6.1 },
  { x: -6.2, z: -6.9 },
];

export const PATH_POINTS: readonly Vec2[] = sampleCatmullRom(PATH_CONTROLS, 8);

/** Signed distance to the irregular clearing edge (negative inside the clearing). */
export function clearingDistance(p: Vec2): number {
  const angle = Math.atan2(p.z - CLEARING.center.z, p.x - CLEARING.center.x);
  const radius =
    CLEARING.radius * (1 + 0.12 * Math.sin(3 * angle + 1) + 0.07 * Math.sin(5 * angle));
  return distance(p, CLEARING.center) - radius;
}

export function ruinsDistance(p: Vec2): number {
  return distance(p, RUINS_SITE.center) - RUINS_SITE.radius;
}

export function pathDistance(p: Vec2): number {
  return distanceToPolyline(p, PATH_POINTS);
}

/**
 * Brightness multiplier for vegetation: 1 at the clearing, darker deeper in the forest.
 * Keeps the clearing warm and readable while the forest edges fade into shadow.
 */
export function forestShade(p: Vec2): number {
  const fromClearing = smoothstep(0.5, 11, clearingDistance(p));
  const nearPath = 1 - smoothstep(PATH_HALF_WIDTH, PATH_HALF_WIDTH + 4, pathDistance(p));
  const darkness = clamp01(fromClearing - nearPath * 0.25);
  return 1 - 0.58 * darkness;
}

export type Placement = {
  readonly variant: number;
  readonly x: number;
  readonly z: number;
  readonly rotationY: number;
  readonly scale: number;
  readonly shade: number;
};

export type VariantCounts = {
  readonly pines: number;
  readonly broadleaf: number;
  readonly deadTrees: number;
  readonly rocks: number;
  readonly bushes: number;
  readonly grass: number;
  readonly flowers: number;
};

export type ForestLayout = {
  readonly [K in keyof VariantCounts]: readonly Placement[];
};

const TREE_SPACING = 1.6;
const GRASS_SPACING = 0.55;

/** True for the backdrop ring outside the area the camera can show in detail. */
export function isBackdrop(p: Vec2): boolean {
  return Math.max(Math.abs(p.x), Math.abs(p.z)) > FOREST_CORE_HALF_SIZE;
}

function isInsideForest(p: Vec2): boolean {
  return Math.abs(p.x) <= FOREST_HALF_SIZE && Math.abs(p.z) <= FOREST_HALF_SIZE;
}

/** Generates all vegetation placements. Deterministic for a given seed. */
export function generateForestLayout(counts: VariantCounts, seed = 20261215): ForestLayout {
  const random = createRandom(seed);
  const place = (variantCount: number, p: Vec2, minScale: number, maxScale: number): Placement => ({
    variant: randomInt(random, variantCount),
    x: p.x,
    z: p.z,
    rotationY: randomRange(random, 0, Math.PI * 2),
    scale: randomRange(random, minScale, maxScale),
    shade: forestShade(p),
  });

  const pines: Placement[] = [];
  const broadleaf: Placement[] = [];
  const deadTrees: Placement[] = [];
  const rocks: Placement[] = [];
  const bushes: Placement[] = [];
  const grass: Placement[] = [];
  const flowers: Placement[] = [];

  // Trees: jittered grid, kept out of the clearing, the path and the ruins site.
  for (let gx = -FOREST_HALF_SIZE; gx <= FOREST_HALF_SIZE; gx += TREE_SPACING) {
    for (let gz = -FOREST_HALF_SIZE; gz <= FOREST_HALF_SIZE; gz += TREE_SPACING) {
      const p = {
        x: gx + randomRange(random, -0.6, 0.6),
        z: gz + randomRange(random, -0.6, 0.6),
      };
      const fromClearing = clearingDistance(p);
      const fromRuins = ruinsDistance(p);
      if (!isInsideForest(p)) continue;
      if (fromClearing < 1.0 || pathDistance(p) < PATH_HALF_WIDTH + 1.1 || fromRuins < 0.4)
        continue;
      // Backdrop ring: sparser, it only needs to hide the end of the ground.
      if (isBackdrop(p) && random() < 0.4) continue;
      // Ragged forest edge: thin out the first ring of trees around the clearing.
      if (fromClearing < 2.5 && random() < 0.35) continue;

      if (fromRuins < 2.8 && random() < 0.45) {
        deadTrees.push(place(counts.deadTrees, p, 0.45, 0.7));
      } else if (random() < (fromClearing < 4 ? 0.35 : 0.08)) {
        broadleaf.push(place(counts.broadleaf, p, 0.4, 0.6));
      } else {
        pines.push(place(counts.pines, p, 0.48, 0.72));
      }
    }
  }

  // Rocks: some along the path, a ring around the ruins site, a few at the clearing edge.
  for (let i = 0; i < PATH_POINTS.length; i += 3) {
    const point = PATH_POINTS[i];
    if (!point || random() > 0.45) continue;
    const side = random() < 0.5 ? -1 : 1;
    const offset = PATH_HALF_WIDTH + randomRange(random, 0.5, 1.1);
    const p = { x: point.x + side * offset * 0.7, z: point.z - side * offset * 0.7 };
    if (pathDistance(p) > PATH_HALF_WIDTH + 0.3) rocks.push(place(counts.rocks, p, 0.35, 0.6));
  }
  for (let i = 0; i < 9; i += 1) {
    const angle = (i / 9) * Math.PI * 2 + randomRange(random, -0.2, 0.2);
    const radius = RUINS_SITE.radius + randomRange(random, 0.2, 1.2);
    const p = {
      x: RUINS_SITE.center.x + Math.cos(angle) * radius,
      z: RUINS_SITE.center.z + Math.sin(angle) * radius,
    };
    if (pathDistance(p) > PATH_HALF_WIDTH + 0.4) rocks.push(place(counts.rocks, p, 0.4, 0.8));
  }
  for (let i = 0; i < 7; i += 1) {
    const angle = randomRange(random, 0, Math.PI * 2);
    const p = {
      x: CLEARING.center.x + Math.cos(angle) * (CLEARING.radius + randomRange(random, 0, 1)),
      z: CLEARING.center.z + Math.sin(angle) * (CLEARING.radius + randomRange(random, 0, 1)),
    };
    if (pathDistance(p) > PATH_HALF_WIDTH + 0.5) rocks.push(place(counts.rocks, p, 0.3, 0.55));
  }

  // Bushes: soften the clearing edge and line the path.
  for (let i = 0; i < 26; i += 1) {
    const angle = (i / 26) * Math.PI * 2 + randomRange(random, -0.1, 0.1);
    const p = {
      x: CLEARING.center.x + Math.cos(angle) * (CLEARING.radius + randomRange(random, 0.2, 1.4)),
      z: CLEARING.center.z + Math.sin(angle) * (CLEARING.radius + randomRange(random, 0.2, 1.4)),
    };
    if (pathDistance(p) > PATH_HALF_WIDTH + 0.5) bushes.push(place(counts.bushes, p, 0.45, 0.75));
  }
  for (let i = 0; i < PATH_POINTS.length; i += 2) {
    const point = PATH_POINTS[i];
    if (!point || random() > 0.5) continue;
    const side = random() < 0.5 ? -1 : 1;
    const offset = PATH_HALF_WIDTH + randomRange(random, 0.9, 1.6);
    const p = { x: point.x + side * offset * 0.7, z: point.z - side * offset * 0.7 };
    if (pathDistance(p) > PATH_HALF_WIDTH + 0.6) bushes.push(place(counts.bushes, p, 0.4, 0.65));
  }

  // Grass: dense on the clearing, along the path and on the ruins site, sparse in the forest.
  const grassHalf = PLAYABLE_HALF_SIZE + 2;
  for (let gx = -grassHalf; gx <= grassHalf; gx += GRASS_SPACING) {
    for (let gz = -grassHalf; gz <= grassHalf; gz += GRASS_SPACING) {
      const p = {
        x: gx + randomRange(random, -0.25, 0.25),
        z: gz + randomRange(random, -0.25, 0.25),
      };
      const onPath = pathDistance(p);
      if (onPath < PATH_HALF_WIDTH * 0.85) continue;
      const fromClearing = clearingDistance(p);
      let density = 0.12;
      if (fromClearing < 0) density = 0.75;
      else if (fromClearing < 1.5) density = 0.5;
      if (onPath < PATH_HALF_WIDTH + 0.8) density = Math.max(density, 0.55);
      if (ruinsDistance(p) < 0.5) density = 0.3;
      if (random() < density) grass.push(place(counts.grass, p, 0.7, 1.15));
    }
  }

  // Flowers: only on the clearing, away from the path.
  let attempts = 0;
  while (flowers.length < 45 && attempts < 600) {
    attempts += 1;
    const p = {
      x: CLEARING.center.x + randomRange(random, -CLEARING.radius, CLEARING.radius),
      z: CLEARING.center.z + randomRange(random, -CLEARING.radius, CLEARING.radius),
    };
    if (clearingDistance(p) < -0.6 && pathDistance(p) > PATH_HALF_WIDTH + 0.4) {
      flowers.push(place(counts.flowers, p, 0.7, 1.1));
    }
  }

  return { pines, broadleaf, deadTrees, rocks, bushes, grass, flowers };
}
