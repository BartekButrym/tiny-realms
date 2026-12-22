import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { DoubleSide, type Mesh, type MeshBasicMaterial } from 'three';
import { footprintOf, getInteractable } from '../../game/interactables';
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
  const { gl, camera, scene } = useThree();
  const ring = useRef<Mesh>(null);
  const material = useRef<MeshBasicMaterial>(null);

  useFrame(({ clock }) => {
    if (!ring.current || !material.current) return;
    const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * PULSE_SPEED);
    material.current.opacity = 0.45 + 0.35 * pulse;
    ring.current.scale.setScalar(1 + 0.05 * pulse);
  });

  // Before anything is near: compiling it on the first meeting would freeze the walk for a moment.
  useEffect(() => {
    if (ring.current) gl.compile(ring.current, camera, scene);
  }, [gl, camera, scene]);

  // The ring stays mounted while hidden, so its shader is kept.
  const object = nearbyId && !busy ? getInteractable(nearbyId) : null;
  const inner = (object ? footprintOf(object) : 0) + RING_GAP;

  return (
    <mesh
      ref={ring}
      visible={object !== null}
      position={[object?.position.x ?? 0, 0.03, object?.position.z ?? 0]}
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
