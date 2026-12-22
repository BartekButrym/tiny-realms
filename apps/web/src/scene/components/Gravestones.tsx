import { useEffect, useMemo } from 'react';
import { BoxGeometry, CylinderGeometry, Matrix4, SphereGeometry, type BufferGeometry } from 'three';
import { GRAVES, type Grave } from '../../game/world/gloomfen';
import { joined, painted } from './simpleGeometry';

const STONES = ['#6d7168', '#5f655e', '#777a6c'];
const EARTH = '#33351f';
const MOSS = '#4d5a2c';
const DEPTH = 0.16;

/** A stone with a rounded top, standing at the origin and facing +Z. */
function slab(color: string): BufferGeometry[] {
  const width = 0.58;
  const height = 0.62;
  return [
    painted(new BoxGeometry(width, height, DEPTH).translate(0, height / 2, 0), color),
    painted(
      new CylinderGeometry(width / 2, width / 2, DEPTH, 14, 1, false, -Math.PI / 2, Math.PI)
        .rotateX(-Math.PI / 2)
        .translate(0, height, 0),
      color,
    ),
    // Moss on one shoulder, and the worn plinth.
    painted(new BoxGeometry(0.2, 0.09, DEPTH + 0.03).translate(-0.2, height - 0.02, 0), MOSS),
    painted(new BoxGeometry(width + 0.14, 0.14, DEPTH + 0.14).translate(0, 0.07, 0), color, 0.8),
  ];
}

function cross(color: string): BufferGeometry[] {
  return [
    painted(new BoxGeometry(0.17, 1.06, DEPTH).translate(0, 0.53, 0), color),
    painted(new BoxGeometry(0.6, 0.17, DEPTH).translate(0, 0.72, 0), color),
    painted(new BoxGeometry(0.4, 0.16, DEPTH + 0.16).translate(0, 0.08, 0), color, 0.8),
    painted(new BoxGeometry(0.22, 0.05, DEPTH + 0.02).translate(0.18, 0.82, 0), MOSS),
  ];
}

function createGrave(grave: Grave, index: number): BufferGeometry[] {
  const color = STONES[index % STONES.length] ?? '#6d7168';
  const lean = new Matrix4().makeRotationZ(grave.lean);
  const place = new Matrix4().makeRotationY(grave.rotation).setPosition(grave.x, 0, grave.z);
  const stone = grave.shape === 'cross' ? cross(color) : slab(color);
  const mound = painted(
    new SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)
      .scale(0.36, 0.13, 0.62)
      .translate(0, 0, 0.78),
    EARTH,
  );
  return [...stone.map((part) => part.applyMatrix4(lean)), mound].map((part) =>
    part.applyMatrix4(place),
  );
}

/** PLACEHOLDER: no pack has gravestones, so they are built from simple shapes (docs/PROGRESS.md). */
export function Gravestones() {
  const geometry = useMemo(() => joined(GRAVES.flatMap(createGrave)), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh name="gravestones" geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={1} metalness={0} />
    </mesh>
  );
}
