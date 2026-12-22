import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry } from 'three';
import type { Vec2 } from '@tiny-realms/engine';
import { FEN_POOLS, poolDistance } from '../../game/world/gloomfen';
import {
  LAKE,
  RIVER_EAST,
  RIVER_HALF_WIDTH,
  RIVER_WEST,
  waterDistance,
} from '../../game/world/water';
import { createWaterMaterial, type WaterLook } from './waterMaterial';

/** Just above the ground. The lake lies over the river's ends, so the two never flicker. */
const RIVER_HEIGHT = 0.03;
const LAKE_HEIGHT = 0.035;
const LAKE_RINGS = 8;
const LAKE_SECTORS = 72;
/** Points across the river, as shares of its half width. */
const RIVER_COLUMNS = [-1, -0.8, -0.5, 0, 0.5, 0.8, 1];

const CLEAR: WaterLook = { shallow: '#5f9c9a', deep: '#2b5f78', foam: '#d5e8e2', sparkle: 1 };
/** Black, still water with a rim of scum. */
const MURKY: WaterLook = { shallow: '#3c4433', deep: '#10191a', foam: '#7d8560', sparkle: 0.35 };

/** Points around a pool, and rings from its middle to its edge. */
const POOL_SECTORS = 28;
const POOL_RINGS = 5;

function toGeometry(
  positions: readonly number[],
  depths: readonly number[],
  indices: number[],
): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute(
    'normal',
    new BufferAttribute(new Float32Array(positions.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3),
  );
  geometry.setAttribute('aDepth', new BufferAttribute(new Float32Array(depths), 1));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * The pools of the fen. Each shape is drawn from its middle line outwards. Where two overlap, both
 * have the same height and, as the depth is that of all of them together, the same colour.
 */
function createPools(): BufferGeometry {
  const positions: number[] = [];
  const depths: number[] = [];
  const indices: number[] = [];
  for (const { a, b, radius } of FEN_POOLS) {
    const heading = Math.atan2(b.z - a.z, b.x - a.x);
    for (let ring = 0; ring <= POOL_RINGS; ring += 1) {
      const first = positions.length / 3;
      const reach = (radius * ring) / POOL_RINGS;
      for (let i = 0; i <= POOL_SECTORS; i += 1) {
        // The first half of the way round belongs to the end at `b`, the second to `a`.
        const half = POOL_SECTORS / 2;
        const end = i <= half ? b : a;
        const angle = heading - Math.PI / 2 + (i / half) * Math.PI;
        const p = { x: end.x + Math.cos(angle) * reach, z: end.z + Math.sin(angle) * reach };
        positions.push(p.x, RIVER_HEIGHT, p.z);
        depths.push(Math.max(0, -poolDistance(p)));
      }
      if (ring === 0) continue;
      const before = first - POOL_SECTORS - 1;
      for (let i = 0; i < POOL_SECTORS; i += 1) {
        indices.push(before + i, before + i + 1, first + i);
        indices.push(before + i + 1, first + i + 1, first + i);
      }
    }
  }
  return toGeometry(positions, depths, indices);
}

/** Every point of the surface knows how far it is from the bank, for the colour and the foam. */
function createSurface(): BufferGeometry {
  const positions: number[] = [];
  const depths: number[] = [];
  const indices: number[] = [];
  const add = (p: Vec2, height: number) => {
    positions.push(p.x, height, p.z);
    depths.push(Math.max(0, -waterDistance(p)));
  };
  /** Joins two rows of `count` points each, the second starting at `next`. */
  const join = (first: number, next: number, count: number) => {
    for (let i = 0; i < count - 1; i += 1) {
      indices.push(first + i, first + i + 1, next + i, first + i + 1, next + i + 1, next + i);
    }
  };

  for (const reach of [RIVER_WEST, RIVER_EAST]) {
    reach.forEach((point, i) => {
      const before = reach[i - 1] ?? point;
      const after = reach[i + 1] ?? point;
      const length = Math.hypot(after.x - before.x, after.z - before.z);
      const side = { x: -(after.z - before.z) / length, z: (after.x - before.x) / length };
      const first = positions.length / 3;
      for (const column of RIVER_COLUMNS) {
        const offset = column * RIVER_HALF_WIDTH;
        add({ x: point.x + side.x * offset, z: point.z + side.z * offset }, RIVER_HEIGHT);
      }
      if (i > 0) join(first - RIVER_COLUMNS.length, first, RIVER_COLUMNS.length);
    });
  }
  for (let ring = 0; ring <= LAKE_RINGS; ring += 1) {
    const first = positions.length / 3;
    const radius = (LAKE.radius * ring) / LAKE_RINGS;
    for (let i = 0; i <= LAKE_SECTORS; i += 1) {
      const angle = (i / LAKE_SECTORS) * Math.PI * 2;
      add(
        {
          x: LAKE.center.x + Math.cos(angle) * radius,
          z: LAKE.center.z + Math.sin(angle) * radius,
        },
        LAKE_HEIGHT,
      );
    }
    if (ring > 0) join(first - LAKE_SECTORS - 1, first, LAKE_SECTORS + 1);
  }

  return toGeometry(positions, depths, indices);
}

/** The river and the lake, and the pools of the fen: flat animated surfaces from the map data. */
export function Water() {
  const time = useMemo(() => ({ value: 0 }), []);
  const surfaces = useMemo(
    () => [
      { name: 'water', geometry: createSurface(), material: createWaterMaterial(time, CLEAR) },
      { name: 'pools', geometry: createPools(), material: createWaterMaterial(time, MURKY) },
    ],
    [time],
  );

  useEffect(
    () => () => {
      for (const { geometry, material } of surfaces) {
        geometry.dispose();
        material.dispose();
      }
    },
    [surfaces],
  );

  useFrame(({ clock }) => {
    time.value = clock.elapsedTime;
  });

  return (
    <>
      {surfaces.map((surface) => (
        <mesh key={surface.name} {...surface} receiveShadow />
      ))}
    </>
  );
}
