import { useEffect, useMemo } from 'react';
import { BufferAttribute, Color, PlaneGeometry } from 'three';
import type { Vec2 } from '@tiny-realms/engine';
import { regionWeight, worldShade } from '../../game/world/look';
import { villageGroundDistance } from '../../game/world/birchford';
import { poolDistance } from '../../game/world/gloomfen';
import { mineDistance, ridgeSpaceDistance } from '../../game/world/greyridge';
import { worldPathDistance } from '../../game/world/paths';
import { waterDistance } from '../../game/world/water';
import { PATH_HALF_WIDTH, clearingDistance, ruinsDistance } from '../forest/layout';
import { smoothstep } from '../forest/geometry';

/**
 * The ground is a square of tiles, so the ones out of view are skipped. It reaches past the
 * edge of the world, as far as the camera can see.
 */
const TILES_PER_SIDE = 6;
const TILE_SIZE = 24;
const TILE_SEGMENTS = 60;
const HALF_SIZE = (TILES_PER_SIDE * TILE_SIZE) / 2;

const CLEARING_GRASS = new Color('#7d9a45');
const FOREST_FLOOR = new Color('#3a4a2a');
const PATH_DIRT = new Color('#8f6f45');
const PATH_EDGE = new Color('#6a6a3a');
const RUINS_GROUND = new Color('#5e5c48');
const WILDS_GRASS = new Color('#4f6233');
const BIRCHFORD_GRASS = new Color('#839c48');
const LAKE_GRASS = new Color('#74913f');
const FEN_MUD = new Color('#4a4d38');
const FEN_SILT = new Color('#23291f');
const RIDGE_STONE = new Color('#77736a');
const RIDGE_GRAVEL = new Color('#8b8478');
const MINE_FLOOR = new Color('#54483b');
const SHORE_SAND = new Color('#a08d5f');
const VILLAGE_DIRT = new Color('#a08457');

/** Slight variation per vertex; it depends only on the place, so tiles meet without a seam. */
function speckle(p: Vec2): number {
  const n = Math.sin(p.x * 127.1 + p.z * 311.7) * 43758.5453;
  return 0.94 + (n - Math.floor(n)) * 0.12;
}

/** The colour of the ground at `p`, written into `color`. */
function groundColor(p: Vec2, color: Color): Color {
  const wilds = smoothstep(14, 26, Math.hypot(p.x, p.z));
  color.copy(FOREST_FLOOR).lerp(WILDS_GRASS, wilds);
  color.lerp(BIRCHFORD_GRASS, regionWeight('birchford', p));
  color.lerp(LAKE_GRASS, regionWeight('mirror_lake', p));
  color.lerp(FEN_MUD, regionWeight('gloomfen', p));
  color.lerp(RIDGE_STONE, regionWeight('greyridge', p));

  color.lerp(CLEARING_GRASS, 1 - smoothstep(-1.5, 2.5, clearingDistance(p)));
  color.lerp(RUINS_GROUND, (1 - smoothstep(-0.5, 1.5, ruinsDistance(p))) * 0.8);
  color.lerp(SHORE_SAND, 1 - smoothstep(0.2, 1.6, waterDistance(p)));

  color.lerp(RIDGE_GRAVEL, (1 - smoothstep(-0.8, 0.6, ridgeSpaceDistance(p))) * 0.7);
  color.lerp(FEN_SILT, 1 - smoothstep(0.1, 1.5, poolDistance(p)));

  color.lerp(VILLAGE_DIRT, 1 - smoothstep(-0.3, 0.6, villageGroundDistance(p)));

  const fromPath = worldPathDistance(p);
  color.lerp(PATH_EDGE, (1 - smoothstep(PATH_HALF_WIDTH, PATH_HALF_WIDTH + 0.8, fromPath)) * 0.6);
  color.lerp(PATH_DIRT, 1 - smoothstep(PATH_HALF_WIDTH * 0.6, PATH_HALF_WIDTH + 0.15, fromPath));

  // Over the path: in the mine only a trace of it is left.
  color.lerp(MINE_FLOOR, (1 - smoothstep(-0.4, 0.8, mineDistance(p))) * 0.88);

  return color.multiplyScalar(worldShade(p) * speckle(p));
}

function createTile(centerX: number, centerZ: number): PlaneGeometry {
  const plane = new PlaneGeometry(TILE_SIZE, TILE_SIZE, TILE_SEGMENTS, TILE_SEGMENTS);
  plane.rotateX(-Math.PI / 2);
  plane.translate(centerX, 0, centerZ);
  const positions = plane.getAttribute('position');
  const colors = new Float32Array(positions.count * 3);
  const color = new Color();
  for (let i = 0; i < positions.count; i += 1) {
    // Rounded, so that neighbouring tiles colour their shared edge the same.
    const p = {
      x: Math.round(positions.getX(i) * 100) / 100,
      z: Math.round(positions.getZ(i) * 100) / 100,
    };
    groundColor(p, color).toArray(colors, i * 3);
  }
  plane.setAttribute('color', new BufferAttribute(colors, 3));
  return plane;
}

/**
 * Flat ground with baked vertex colours: each region's own ground, the dirt paths, the square of
 * Birchford, sand along the water, and the clearing and the ruins site of the old forest.
 */
export function Ground() {
  const tiles = useMemo(() => {
    const result: PlaneGeometry[] = [];
    for (let row = 0; row < TILES_PER_SIDE; row += 1) {
      for (let column = 0; column < TILES_PER_SIDE; column += 1) {
        result.push(
          createTile((column + 0.5) * TILE_SIZE - HALF_SIZE, (row + 0.5) * TILE_SIZE - HALF_SIZE),
        );
      }
    }
    return result;
  }, []);

  useEffect(
    () => () => {
      for (const tile of tiles) tile.dispose();
    },
    [tiles],
  );

  return (
    <>
      {tiles.map((geometry) => (
        <mesh key={geometry.uuid} geometry={geometry} receiveShadow>
          <meshStandardMaterial vertexColors roughness={1} metalness={0} />
        </mesh>
      ))}
    </>
  );
}
