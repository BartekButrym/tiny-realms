import type { Vec2 } from '@tiny-realms/engine';
import {
  PATH_HALF_WIDTH,
  type ForestLayout,
  type Placement,
  type VariantCounts,
} from '../../scene/forest/layout';
import { distance } from '../../scene/forest/geometry';
import { createRandom, randomInt, randomRange } from '../../scene/forest/random';
import { areaAt, worldShade, type Area } from './look';
import { GRAVEYARD_BUSHES } from './gloomfen';
import { SHORE_ROCKS } from './mirrorLake';
import { VILLAGE_BIRCHES } from './birchford';
import { innerPathDistance, mainPathDistance, newPathDistance } from './paths';
import { RIDGE_ROCKS } from './greyridge';
import { builtDistance, hidesTheMine, wallDistance } from './places';
import { WORLD_HALF_SIZE, getRegion } from './regions';
import { waterDistance } from './water';

/** The vegetation of the whole world: the old forest's kinds plus birches and maples. */
export type WorldVariantCounts = VariantCounts & {
  readonly birches: number;
  readonly maples: number;
};
export type VegetationKind = keyof WorldVariantCounts;
export type WorldVegetation = { readonly [K in VegetationKind]: readonly Placement[] };

type TreeKind = 'pines' | 'broadleaf' | 'deadTrees' | 'birches' | 'maples';

/** What grows in an area. Densities are chances per cell of the grids below, 0 to 1. */
type AreaLook = {
  readonly trees: number;
  /** Shares of the tree kinds; they add up to 1. */
  readonly treeKinds: readonly (readonly [TreeKind, number])[];
  readonly rocks: number;
  readonly rockScale: readonly [number, number];
  readonly bushes: number;
  readonly grass: number;
  readonly flowers: number;
};

const SMALL_ROCKS = [0.35, 0.8] as const;

const LOOKS: Readonly<Record<Area, AreaLook>> = {
  // Only the outer edge: the forest itself comes from its own, older layout.
  forgotten_forest: {
    trees: 0.75,
    treeKinds: [
      ['pines', 0.9],
      ['broadleaf', 0.1],
    ],
    rocks: 0.03,
    rockScale: SMALL_ROCKS,
    bushes: 0.05,
    grass: 0.12,
    flowers: 0,
  },
  wilds: {
    trees: 0.5,
    treeKinds: [
      ['pines', 0.72],
      ['broadleaf', 0.18],
      ['birches', 0.06],
      ['maples', 0.04],
    ],
    rocks: 0.03,
    rockScale: SMALL_ROCKS,
    bushes: 0.08,
    grass: 0.16,
    flowers: 0.006,
  },
  birchford: {
    trees: 0.34,
    treeKinds: [
      ['birches', 0.88],
      ['broadleaf', 0.12],
    ],
    rocks: 0.015,
    rockScale: SMALL_ROCKS,
    bushes: 0.1,
    grass: 0.42,
    flowers: 0.05,
  },
  mirror_lake: {
    trees: 0.48,
    treeKinds: [
      ['maples', 0.9],
      ['birches', 0.1],
    ],
    rocks: 0.05,
    rockScale: SMALL_ROCKS,
    bushes: 0.1,
    grass: 0.4,
    flowers: 0.03,
  },
  gloomfen: {
    trees: 0.4,
    treeKinds: [
      ['deadTrees', 0.93],
      ['pines', 0.07],
    ],
    rocks: 0.05,
    rockScale: SMALL_ROCKS,
    bushes: 0.03,
    grass: 0.3,
    flowers: 0,
  },
  greyridge: {
    trees: 0.1,
    treeKinds: [
      ['pines', 0.8],
      ['deadTrees', 0.2],
    ],
    rocks: 0.34,
    rockScale: [0.9, 2.2],
    bushes: 0.01,
    grass: 0.06,
    flowers: 0,
  },
};

const TREE_SCALE: Readonly<Record<TreeKind, readonly [number, number]>> = {
  pines: [0.48, 0.72],
  broadleaf: [0.4, 0.6],
  deadTrees: [0.45, 0.7],
  birches: [0.42, 0.62],
  maples: [0.4, 0.58],
};

const TREE_SPACING = 2;
/** Rocks and bushes share this grid. */
const DETAIL_SPACING = 2.4;
const GRASS_SPACING = 0.55;

/** Vegetation goes on past the edge of the world, as far as the camera can see. */
export const BACKDROP_HALF_SIZE = WORLD_HALF_SIZE + 18;
const GRASS_HALF_SIZE = WORLD_HALF_SIZE + 8;

/** The square already filled by the old forest: its trees, and its undergrowth. */
const OLD_TREES_HALF_SIZE = 20;
const OLD_UNDERGROWTH_HALF_SIZE = 14.3;

/** Open ground in the middle of the regions, where the buildings of the next stages go. */
const OPEN_CENTRES = [
  { center: getRegion('birchford').center, radius: 8 },
  { center: getRegion('gloomfen').center, radius: 5 },
  { center: getRegion('greyridge').center, radius: 5 },
];

const TREE_PATH_GAP = PATH_HALF_WIDTH + 1.1;
const DETAIL_PATH_GAP = PATH_HALF_WIDTH + 0.5;
const GRASS_PATH_GAP = PATH_HALF_WIDTH * 0.85;
const TREE_WATER_GAP = 1.2;
const DETAIL_WATER_GAP = 0.8;
const GRASS_WATER_GAP = 0.25;
/** From buildings, props, doors and the village's trodden ground (`builtDistance`). */
const TREE_PLACE_GAP = 1;
const TREE_WALL_GAP = 1.9;
const ROCK_PLACE_GAP = 1.1;
/** At scale 1. */
const TREE_HEIGHT = 6.5;
const ROCK_HEIGHT = 1.95;
const BUSH_PLACE_GAP = 0.6;
const GRASS_PLACE_GAP = 0.1;

const isWithin = (p: Vec2, halfSize: number) =>
  Math.abs(p.x) <= halfSize && Math.abs(p.z) <= halfSize;
const isInOpenCentre = (p: Vec2) =>
  OPEN_CENTRES.some(({ center, radius }) => distance(p, center) < radius);

/**
 * Generates the vegetation outside the old forest. Deterministic for a given seed. Everything in it
 * comes from one random stream: a rule changed here for one place moves the plants of all the
 * others. What is added later filters the result instead (`dressPlaces`).
 */
function generateOutside(counts: WorldVariantCounts, seed: number): WorldVegetation {
  const random = createRandom(seed);
  const result = {
    pines: [] as Placement[],
    broadleaf: [] as Placement[],
    deadTrees: [] as Placement[],
    rocks: [] as Placement[],
    bushes: [] as Placement[],
    grass: [] as Placement[],
    flowers: [] as Placement[],
    birches: [] as Placement[],
    maples: [] as Placement[],
  };
  const add = (kind: VegetationKind, p: Vec2, [min, max]: readonly [number, number]) => {
    result[kind].push({
      variant: randomInt(random, counts[kind]),
      x: p.x,
      z: p.z,
      rotationY: randomRange(random, 0, Math.PI * 2),
      scale: randomRange(random, min, max),
      shade: worldShade(p),
    });
  };
  /** Visits a jittered point in every cell of a square grid. */
  const scatter = (halfSize: number, spacing: number, visit: (p: Vec2) => void) => {
    const jitter = spacing * 0.38;
    for (let x = -halfSize; x <= halfSize; x += spacing) {
      for (let z = -halfSize; z <= halfSize; z += spacing) {
        visit({
          x: x + randomRange(random, -jitter, jitter),
          z: z + randomRange(random, -jitter, jitter),
        });
      }
    }
  };

  scatter(BACKDROP_HALF_SIZE, TREE_SPACING, (p) => {
    if (isWithin(p, OLD_TREES_HALF_SIZE) || isInOpenCentre(p)) return;
    const look = LOOKS[areaAt(p, random())];
    if (random() >= look.trees) return;
    if (mainPathDistance(p) < TREE_PATH_GAP || waterDistance(p) < TREE_WATER_GAP) return;
    let pick = random();
    const kind = look.treeKinds.find(([, share]) => (pick -= share) < 0)?.[0] ?? 'pines';
    add(kind, p, TREE_SCALE[kind]);
  });

  scatter(BACKDROP_HALF_SIZE, DETAIL_SPACING, (p) => {
    if (isWithin(p, OLD_UNDERGROWTH_HALF_SIZE) || isInOpenCentre(p)) return;
    const look = LOOKS[areaAt(p, random())];
    const pick = random();
    const isRock = pick < look.rocks;
    if (!isRock && pick >= look.rocks + look.bushes) return;
    // The largest rocks are about one unit in radius at scale 1.
    const extra = isRock ? look.rockScale[1] : 0;
    if (mainPathDistance(p) < DETAIL_PATH_GAP + extra) return;
    if (waterDistance(p) < DETAIL_WATER_GAP + extra * 0.5) return;
    if (isRock) add('rocks', p, look.rockScale);
    else add('bushes', p, [0.45, 0.75]);
  });

  scatter(GRASS_HALF_SIZE, GRASS_SPACING, (p) => {
    if (isWithin(p, OLD_UNDERGROWTH_HALF_SIZE)) return;
    const look = LOOKS[areaAt(p, random())];
    const onPath = mainPathDistance(p);
    if (onPath < GRASS_PATH_GAP || waterDistance(p) < GRASS_WATER_GAP) return;
    // The edges of the paths are greener, as in the old forest.
    const lush = look.grass > 0.1 && onPath < PATH_HALF_WIDTH + 0.8;
    const grass = lush ? Math.max(look.grass, 0.4) : look.grass;
    const pick = random();
    if (pick < look.flowers) {
      if (onPath > PATH_HALF_WIDTH + 0.4) add('flowers', p, [0.7, 1.1]);
    } else if (pick < look.flowers + grass) {
      add('grass', p, [0.7, 1.15]);
    }
  });

  return result;
}

/** The old forest with room made for the new paths; everything else stays where it was. */
function clearNewPaths(forest: ForestLayout): ForestLayout {
  const keep = (gap: number) => (p: Placement) => newPathDistance(p) >= gap;
  return {
    pines: forest.pines.filter(keep(TREE_PATH_GAP)),
    broadleaf: forest.broadleaf.filter(keep(TREE_PATH_GAP)),
    deadTrees: forest.deadTrees.filter(keep(TREE_PATH_GAP)),
    rocks: forest.rocks.filter(keep(DETAIL_PATH_GAP + 0.3)),
    bushes: forest.bushes.filter(keep(DETAIL_PATH_GAP)),
    grass: forest.grass.filter(keep(GRASS_PATH_GAP)),
    flowers: forest.flowers.filter(keep(GRASS_PATH_GAP)),
  };
}

/** Room for the buildings and everything around them, and what is placed there by hand. */
function dressPlaces(world: WorldVegetation, counts: WorldVariantCounts): WorldVegetation {
  const keep = (gap: number, pathGap: number) => (p: Placement) =>
    builtDistance(p) >= gap && innerPathDistance(p) >= pathGap;
  const trees = (p: Placement) =>
    keep(TREE_PLACE_GAP, TREE_PATH_GAP)(p) &&
    wallDistance(p) >= TREE_WALL_GAP &&
    !hidesTheMine(p, TREE_HEIGHT * p.scale);
  const rocks = (p: Placement) =>
    keep(ROCK_PLACE_GAP, DETAIL_PATH_GAP + 0.6)(p) && !hidesTheMine(p, ROCK_HEIGHT * p.scale);
  const placedRocks = [...SHORE_ROCKS, ...RIDGE_ROCKS].map((rock) => ({
    ...rock,
    shade: worldShade(rock),
  }));
  const graveyardBushes = GRAVEYARD_BUSHES.map((bush, i) => ({
    ...bush,
    rotationY: i * 2.4,
    shade: worldShade(bush),
  }));
  const [minScale, maxScale] = TREE_SCALE.birches;
  const villageBirches = VILLAGE_BIRCHES.map((p, i) => ({
    ...p,
    variant: i % counts.birches,
    // Any angle will do, as long as no two neighbours share it.
    rotationY: i * 2.4,
    scale: minScale + ((i * 0.37) % 1) * (maxScale - minScale),
    shade: worldShade(p),
  }));
  return {
    pines: world.pines.filter(trees),
    broadleaf: world.broadleaf.filter(trees),
    deadTrees: world.deadTrees.filter(trees),
    birches: [...world.birches.filter(trees), ...villageBirches],
    maples: world.maples.filter(trees),
    rocks: [...world.rocks.filter(rocks), ...placedRocks],
    bushes: [...world.bushes.filter(keep(BUSH_PLACE_GAP, DETAIL_PATH_GAP)), ...graveyardBushes],
    grass: world.grass.filter(keep(GRASS_PLACE_GAP, GRASS_PATH_GAP)),
    flowers: world.flowers.filter(keep(GRASS_PLACE_GAP, GRASS_PATH_GAP)),
  };
}

/** All vegetation: the old forest where it always was, and the rest of the world around it. */
export function generateWorldVegetation(
  forest: ForestLayout,
  counts: WorldVariantCounts,
  seed = 20261222,
): WorldVegetation {
  const outside = generateOutside(counts, seed);
  const inside = clearNewPaths(forest);
  return dressPlaces(
    {
      pines: [...inside.pines, ...outside.pines],
      broadleaf: [...inside.broadleaf, ...outside.broadleaf],
      deadTrees: [...inside.deadTrees, ...outside.deadTrees],
      rocks: [...inside.rocks, ...outside.rocks],
      bushes: [...inside.bushes, ...outside.bushes],
      grass: [...inside.grass, ...outside.grass],
      flowers: [...inside.flowers, ...outside.flowers],
      birches: outside.birches,
      maples: outside.maples,
    },
    counts,
  );
}
