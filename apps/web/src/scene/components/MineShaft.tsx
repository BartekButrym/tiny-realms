import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { DodecahedronGeometry, type BufferGeometry, type Mesh } from 'three';
import { questState } from '@tiny-realms/engine';
import { SHAFT_FRAME } from '../../game/world/greyridge';
import { useGameStore } from '../../store/gameStore';
import { joined, painted } from './simpleGeometry';

const STONE = '#6a6660';
/** Boulders between the posts, in the axes of the frame: place, height and size. */
const BOULDERS = [
  { x: -1.15, y: 0.35, z: 0.1, size: 0.5 },
  { x: -0.35, y: 0.38, z: 0.18, size: 0.55 },
  { x: 0.5, y: 0.34, z: 0.12, size: 0.52 },
  { x: 1.2, y: 0.36, z: 0.08, size: 0.48 },
  { x: -0.8, y: 1.05, z: 0, size: 0.5 },
  { x: 0.1, y: 1.1, z: 0.05, size: 0.54 },
  { x: 0.95, y: 1.02, z: 0, size: 0.48 },
  { x: -0.35, y: 1.8, z: -0.05, size: 0.46 },
  { x: 0.5, y: 1.78, z: -0.05, size: 0.44 },
] as const;
/** The monsters are down the shaft by then; the fall itself is quick. */
const FALL_AFTER = 2.4;
const FALL_SECONDS = 0.45;
const FALL_HEIGHT = 2.6;

const createBoulders = (): BufferGeometry =>
  joined(
    BOULDERS.map(({ x, y, z, size }, i) =>
      painted(
        new DodecahedronGeometry(size)
          .rotateY(i * 1.3)
          .rotateX(i * 0.7)
          .translate(x, y, z),
        STONE,
        0.75 + (i % 4) * 0.12,
      ),
    ),
  );

/**
 * The old shaft at the back of the arena: darkness between the posts, and the boulders that shut it
 * once the hero has brought it down. PLACEHOLDER: simple shapes (docs/PROGRESS.md).
 */
export function MineShaft() {
  const collapsed = useGameStore(
    ({ shownRules }) => questState(shownRules, 'silent_mine').approach === 'collapse_shaft',
  );
  // In a loaded game the boulders have fallen long ago.
  const [wasCollapsed] = useState(collapsed);
  const boulders = useMemo(createBoulders, []);
  useEffect(() => () => boulders.dispose(), [boulders]);
  const fall = useRef<Mesh>(null);
  const clock = useRef(wasCollapsed ? Infinity : 0);

  useFrame((_, delta) => {
    if (!collapsed || !fall.current) return;
    clock.current += delta;
    const share = Math.min(1, Math.max(0, (clock.current - FALL_AFTER) / FALL_SECONDS));
    fall.current.visible = share > 0;
    fall.current.position.y = (1 - share * share) * FALL_HEIGHT;
  });

  const { x, z, rotation } = SHAFT_FRAME;
  return (
    <group name="mine-shaft" position={[x, 0, z]} rotation-y={rotation}>
      {/* Before the rocks of the wall, which reach up to the middle of the frame. */}
      <mesh position={[0, 1.4, 0.05]}>
        <planeGeometry args={[3.3, 2.8]} />
        <meshBasicMaterial color="#0c0a09" />
      </mesh>
      {collapsed && (
        <mesh ref={fall} geometry={boulders} visible={wasCollapsed} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={1} metalness={0} />
        </mesh>
      )}
    </group>
  );
}
