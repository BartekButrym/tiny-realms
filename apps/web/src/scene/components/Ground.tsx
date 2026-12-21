import { useEffect, useMemo } from 'react';
import { BufferAttribute, Color, PlaneGeometry } from 'three';
import {
  FOREST_HALF_SIZE,
  PATH_HALF_WIDTH,
  clearingDistance,
  forestShade,
  pathDistance,
  ruinsDistance,
} from '../forest/layout';
import { smoothstep } from '../forest/geometry';
import { createRandom } from '../forest/random';

const SIZE = (FOREST_HALF_SIZE + 4) * 2;
const SEGMENTS = 120;

const CLEARING_GRASS = new Color('#7d9a45');
const FOREST_FLOOR = new Color('#3a4a2a');
const PATH_DIRT = new Color('#8f6f45');
const PATH_EDGE = new Color('#6a6a3a');
const RUINS_GROUND = new Color('#5e5c48');

/**
 * Flat ground with baked vertex colours: warm grass on the clearing, a dirt path,
 * worn ground on the ruins site and a darker forest floor towards the edges.
 */
export function Ground() {
  const geometry = useMemo(() => {
    const plane = new PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS);
    plane.rotateX(-Math.PI / 2);

    const positions = plane.getAttribute('position');
    const colors = new Float32Array(positions.count * 3);
    const random = createRandom(7);
    const color = new Color();

    for (let i = 0; i < positions.count; i += 1) {
      const p = { x: positions.getX(i), z: positions.getZ(i) };

      const clearing = 1 - smoothstep(-1.5, 2.5, clearingDistance(p));
      color.copy(FOREST_FLOOR).lerp(CLEARING_GRASS, clearing);

      const ruins = 1 - smoothstep(-0.5, 1.5, ruinsDistance(p));
      color.lerp(RUINS_GROUND, ruins * 0.8);

      const fromPath = pathDistance(p);
      color.lerp(
        PATH_EDGE,
        (1 - smoothstep(PATH_HALF_WIDTH, PATH_HALF_WIDTH + 0.8, fromPath)) * 0.6,
      );
      color.lerp(
        PATH_DIRT,
        1 - smoothstep(PATH_HALF_WIDTH * 0.6, PATH_HALF_WIDTH + 0.15, fromPath),
      );

      // Darken towards the forest edges and add slight per-vertex variation.
      color.multiplyScalar(forestShade(p) * (0.94 + random() * 0.12));
      color.toArray(colors, i * 3);
    }

    plane.setAttribute('color', new BufferAttribute(colors, 3));
    return plane;
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={1} metalness={0} />
    </mesh>
  );
}
