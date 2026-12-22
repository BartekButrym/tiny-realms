import { useEffect, useMemo } from 'react';
import { BoxGeometry, CylinderGeometry, type BufferGeometry } from 'three';
import { PICKUP_OBJECTS, type PickupObject } from '../../game/interactables';
import { isPickupThere } from '../../game/world/worldMap';
import { useGameStore } from '../../store/gameStore';
import { joined, painted } from './simpleGeometry';

const BARK = '#8d6238';
const CUT = '#d9b27c';
const ROPE = '#d8c79a';
const LOG_LENGTH = 1.15;
const LOG_RADIUS = 0.11;
/** Three logs on the ground, two on them, one on top: along the X axis. */
const LOG_ROWS = [
  { y: 0, z: [-1, 0, 1] },
  { y: 1, z: [-0.5, 0.5] },
  { y: 2, z: [0] },
] as const;
const ROW_HEIGHT = LOG_RADIUS * 1.75;

function createTimber(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const log = (radius: number, length: number, y: number, z: number, x: number) =>
    new CylinderGeometry(radius, radius, length, 8).rotateZ(Math.PI / 2).translate(x, y, z);
  LOG_ROWS.forEach((row, level) => {
    row.z.forEach((place, index) => {
      const y = LOG_RADIUS + row.y * ROW_HEIGHT;
      const z = place * LOG_RADIUS * 2.05;
      const x = ((level + index) % 3) * 0.05 - 0.05;
      parts.push(painted(log(LOG_RADIUS, LOG_LENGTH, y, z, x), BARK, 1 - 0.09 * (index % 3)));
      // The pale wood of the cut ends, a touch longer than the bark.
      parts.push(painted(log(LOG_RADIUS * 0.8, LOG_LENGTH + 0.02, y, z, x), CUT));
    });
  });
  for (const x of [-0.32, 0.32]) {
    for (const side of [-1, 1]) {
      parts.push(
        painted(
          new BoxGeometry(0.06, 0.62, 0.03).rotateX(side * -0.52).translate(x, 0.28, side * 0.27),
          ROPE,
        ),
      );
    }
  }
  return joined(parts);
}

function Pickup({
  object,
  geometry,
}: {
  readonly object: PickupObject;
  readonly geometry: BufferGeometry;
}) {
  const there = useGameStore((state) => isPickupThere(object, state.shownRules));
  const { x, z } = object.position;
  return (
    <mesh
      name={object.id}
      visible={there}
      geometry={geometry}
      position={[x, 0, z]}
      rotation-y={object.facing}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial vertexColors roughness={1} metalness={0} />
    </mesh>
  );
}

/** PLACEHOLDER: no pack has a bundle of logs, so it is built from cylinders (docs/PROGRESS.md). */
export function Pickups() {
  const timber = useMemo(createTimber, []);
  useEffect(() => () => timber.dispose(), [timber]);
  return PICKUP_OBJECTS.map((object) => (
    <Pickup key={object.id} object={object} geometry={timber} />
  ));
}
