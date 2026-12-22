import { useEffect, useMemo } from 'react';
import { BoxGeometry, CylinderGeometry, Quaternion, SphereGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { FISHING_SPOT } from '../../game/world/mirrorLake';
import { PIER } from '../../game/world/water';
import { joined, painted } from './simpleGeometry';

const WOOD = '#8a6440';
const POST = '#6b4a2e';
/** The hero walks on the plane at height 0: the planks lie as low as the water allows. */
const DECK_TOP = 0.07;
const DECK_THICKNESS = 0.08;
const PLANK = 0.3;
const PLANK_GAP = 0.035;
/** Slightly different lengths and colours, repeating along the pier. */
const PLANK_LOOKS = [
  { shade: 1, extra: 0 },
  { shade: 0.86, extra: 0.05 },
  { shade: 0.95, extra: -0.03 },
  { shade: 0.8, extra: 0.02 },
  { shade: 1.06, extra: -0.05 },
];

/** A thin round stick from `from` to `to`. */
function stick(from: Vector3, to: Vector3, start: number, end: number): BufferGeometry {
  const direction = to.clone().sub(from);
  return new CylinderGeometry(end, start, direction.length(), 6)
    .applyQuaternion(
      new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.clone().normalize()),
    )
    .translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
}

function createPier(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const length = PIER.shoreZ - PIER.endZ;
  const count = Math.round(length / PLANK);
  for (let i = 0; i < count; i += 1) {
    const look = PLANK_LOOKS[i % PLANK_LOOKS.length] ?? { shade: 1, extra: 0 };
    parts.push(
      painted(
        new BoxGeometry(
          PIER.halfWidth * 2 + look.extra,
          DECK_THICKNESS,
          length / count - PLANK_GAP,
        ).translate(
          PIER.x + look.extra / 2,
          DECK_TOP - DECK_THICKNESS / 2,
          PIER.endZ + ((i + 0.5) * length) / count,
        ),
        WOOD,
        look.shade,
      ),
    );
  }
  // Posts on both sides, from the water's edge to the end.
  for (const side of [-1, 1]) {
    for (const z of [PIER.shoreZ - 0.7, (PIER.shoreZ + PIER.endZ) / 2, PIER.endZ + 0.15]) {
      parts.push(
        painted(
          new CylinderGeometry(0.1, 0.12, 0.7, 7).translate(
            PIER.x + side * (PIER.halfWidth + 0.08),
            0.25,
            z,
          ),
          POST,
        ),
      );
    }
  }
  // The rod rests on the edge beside the fisherman; its line hangs into the lake.
  const grip = new Vector3(PIER.x + PIER.halfWidth - 0.1, 0.12, FISHING_SPOT.z - 0.55);
  const tip = new Vector3(grip.x + 1.9, 1.35, grip.z - 0.15);
  const float = new Vector3(tip.x + 0.25, 0.06, tip.z);
  parts.push(painted(stick(grip, tip, 0.035, 0.012), '#a37b45'));
  parts.push(painted(stick(tip, float, 0.008, 0.008), '#e8e4d8'));
  parts.push(
    painted(new SphereGeometry(0.07, 8, 6).translate(float.x, float.y, float.z), '#b8402f'),
  );
  return joined(parts);
}

/** PLACEHOLDER: no pack has a pier, so it is built from boxes and cylinders (docs/PROGRESS.md). */
export function Pier() {
  const geometry = useMemo(createPier, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh name="pier" geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={1} metalness={0} />
    </mesh>
  );
}
