import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { ConeGeometry, CylinderGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, InstancedMesh } from 'three';
import type { Reed } from '../../game/world/mirrorLake';
import { joined, painted } from './simpleGeometry';

/** One clump: leaning blades and two cattails. Each entry is [x, z, height, lean x, lean z]. */
const BLADES = [
  [0, 0, 1.15, 0.05, 0.02],
  [0.1, 0.06, 0.9, 0.22, 0.1],
  [-0.09, 0.08, 1, -0.2, 0.12],
  [0.04, -0.11, 0.8, 0.08, -0.26],
  [-0.12, -0.05, 0.7, -0.28, -0.1],
] as const;
const CATTAILS = [
  [0.05, 0.03, 1.3, 0.09, -0.04],
  [-0.05, -0.04, 1.1, -0.1, 0.07],
] as const;

function createClump(): BufferGeometry {
  const up = new Vector3(0, 1, 0);
  const lean = (geometry: BufferGeometry, x: number, z: number, leanX: number, leanZ: number) =>
    geometry
      .applyQuaternion(
        new Quaternion().setFromUnitVectors(up, new Vector3(leanX, 1, leanZ).normalize()),
      )
      .translate(x, 0, z);
  return joined([
    ...BLADES.map(([x, z, height, leanX, leanZ], i) =>
      lean(
        painted(
          new ConeGeometry(0.035, height, 3).translate(0, height / 2, 0),
          '#6f8f3e',
          0.85 + (i % 3) * 0.12,
        ),
        x,
        z,
        leanX,
        leanZ,
      ),
    ),
    ...CATTAILS.flatMap(([x, z, height, leanX, leanZ]) => [
      lean(
        painted(
          new CylinderGeometry(0.01, 0.014, height, 4).translate(0, height / 2, 0),
          '#7f8d45',
        ),
        x,
        z,
        leanX,
        leanZ,
      ),
      lean(
        painted(new CylinderGeometry(0.04, 0.04, 0.22, 6).translate(0, height - 0.1, 0), '#5f3d22'),
        x,
        z,
        leanX,
        leanZ,
      ),
    ]),
  ]);
}

/**
 * PLACEHOLDER: no pack has reeds, so a clump is built from cones (docs/PROGRESS.md). `tint` is
 * multiplied with the green of the lake's reeds.
 */
export function Reeds({
  reeds,
  tint = '#ffffff',
}: {
  readonly reeds: readonly Reed[];
  readonly tint?: string;
}) {
  const geometry = useMemo(createClump, []);
  const mesh = useRef<InstancedMesh>(null);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useLayoutEffect(() => {
    const instances = mesh.current;
    if (!instances) return;
    const up = new Vector3(0, 1, 0);
    reeds.forEach((reed, i) => {
      instances.setMatrixAt(
        i,
        new Matrix4().compose(
          new Vector3(reed.x, 0, reed.z),
          new Quaternion().setFromAxisAngle(up, reed.rotationY),
          new Vector3(reed.scale, reed.scale, reed.scale),
        ),
      );
    });
    instances.instanceMatrix.needsUpdate = true;
    instances.computeBoundingSphere();
  }, [reeds]);

  return (
    <instancedMesh ref={mesh} name="reeds" args={[geometry, undefined, reeds.length]} receiveShadow>
      <meshStandardMaterial color={tint} vertexColors roughness={1} metalness={0} />
    </instancedMesh>
  );
}
