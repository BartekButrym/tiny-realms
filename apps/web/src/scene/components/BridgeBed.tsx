import { BRIDGE } from '../../game/world/water';

/** Between the river (0.03) and the lowest stones of the road (0.06). */
const TOP = 0.045;
const THICKNESS = 0.2;
/** A little narrower and shorter than the three sections of the bridge. */
const WIDTH = 2.7;
const LENGTH = 8;

/** The dark bed under the road of the whole bridge: without it the water shines through the joints. */
export function BridgeBed() {
  const { center, across } = BRIDGE;
  return (
    <mesh
      name="bridge-bed"
      position={[center.x, TOP - THICKNESS / 2, center.z]}
      rotation-y={Math.atan2(across.x, across.z)}
      receiveShadow
    >
      <boxGeometry args={[WIDTH, THICKNESS, LENGTH]} />
      <meshStandardMaterial color="#37322a" roughness={1} />
    </mesh>
  );
}
