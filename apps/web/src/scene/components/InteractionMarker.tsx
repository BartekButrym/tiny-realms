import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { DoubleSide, type Mesh, type MeshBasicMaterial } from 'three';
import { getInteractable } from '../../game/interactables';
import { isCombatShown, screenShown, useGameStore } from '../../store/gameStore';

/** Gap between the object's footprint and the ring, in map units. */
const RING_GAP = 0.15;
const RING_WIDTH = 0.08;
const PULSE_SPEED = 3;

/**
 * A softly pulsing ring on the ground under the object that E would interact with, so the
 * player can see which one the hint refers to. Hidden while the hint is.
 */
export function InteractionMarker() {
  const nearbyId = useGameStore((state) => state.nearbyInteractableId);
  // Hidden together with the E hint: in a dialogue, on the dice panel and in a fight.
  const busy = useGameStore(
    (state) =>
      state.dialogue !== null ||
      state.pendingRolls.length > 0 ||
      isCombatShown(state) ||
      screenShown(state) !== null,
  );
  const ring = useRef<Mesh>(null);
  const material = useRef<MeshBasicMaterial>(null);

  useFrame(({ clock }) => {
    if (!ring.current || !material.current) return;
    const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * PULSE_SPEED);
    material.current.opacity = 0.45 + 0.35 * pulse;
    ring.current.scale.setScalar(1 + 0.05 * pulse);
  });

  if (!nearbyId || busy) return null;
  const object = getInteractable(nearbyId);
  const inner = object.collisionRadius + RING_GAP;

  return (
    <mesh
      ref={ring}
      position={[object.position.x, 0.03, object.position.z]}
      rotation-x={-Math.PI / 2}
      renderOrder={1}
    >
      <ringGeometry args={[inner, inner + RING_WIDTH, 48]} />
      <meshBasicMaterial
        ref={material}
        color="#ffd68a"
        transparent
        depthWrite={false}
        side={DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}
