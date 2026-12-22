import { useEffect, useMemo } from 'react';
import {
  BoxGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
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

const GOLD = '#d8a93a';
const TARNISH = '#7d6a3a';
const STONE = '#6b6f66';
const GEM = '#63c7d6';

/** A medallion leaning on a stone, larger than life so that it is seen from the camera. */
function createMedallion(): BufferGeometry {
  const lean = -0.5;
  const upright = (part: BufferGeometry) => part.rotateX(lean).translate(0, 0.2, 0.17);
  const disc = (radius: number, depth: number) =>
    new CylinderGeometry(radius, radius, depth, 18).rotateX(Math.PI / 2);
  return joined(
    [
      painted(new DodecahedronGeometry(0.2).scale(1.2, 0.8, 0.8).translate(0, 0.1, -0.06), STONE),
      painted(upright(disc(0.17, 0.035)), TARNISH),
      painted(upright(disc(0.135, 0.05)), GOLD),
      painted(upright(disc(0.05, 0.075)), GEM),
      // The chain, lying on the ground before it.
      painted(
        new TorusGeometry(0.17, 0.016, 5, 20).rotateX(Math.PI / 2).translate(0.1, 0.02, 0.36),
        GOLD,
      ),
    ].map((part) => (part.index ? part.toNonIndexed() : part)),
  );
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

/** PLACEHOLDER: no pack has a bundle of logs or a medallion, so they are built from simple shapes. */
export function Pickups() {
  const geometries = useMemo(() => ({ timber: createTimber(), medallion: createMedallion() }), []);
  useEffect(
    () => () => {
      for (const geometry of Object.values(geometries)) geometry.dispose();
    },
    [geometries],
  );
  return PICKUP_OBJECTS.map((object) => (
    <Pickup key={object.id} object={object} geometry={geometries[object.looks]} />
  ));
}
