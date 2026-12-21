import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import type { Group, PointLight } from 'three';
import { FLAME_MODEL } from '../assets/propModels';
import { disposeModelMaterials, prepareModel } from '../assets/prepareModel';
import { CAMPFIRE_POSITION } from '../forest/props';

useGLTF.preload(FLAME_MODEL.url);

/** Height of the flames over the logs, and of the light that warms the clearing. */
const FLAME_HEIGHT = 0.18;
const LIGHT_HEIGHT = 1.2;
const LIGHT_INTENSITY = 16;

/**
 * The flames over the campfire and their flickering warm light, which lights the clearing
 * (the scene's only point light, without shadows). The flicker is a sum of slow sines, so it
 * breathes rather than strobes.
 */
export function Campfire() {
  const { scene, animations } = useGLTF(FLAME_MODEL.url);
  const flame = useMemo(() => {
    const prepared = prepareModel(scene);
    prepared.traverse((child) => (child.castShadow = false));
    return prepared;
  }, [scene]);
  const root = useRef<Group>(null);
  const light = useRef<PointLight>(null);
  const { actions } = useAnimations(animations, root);

  useEffect(() => () => disposeModelMaterials(flame), [flame]);

  useEffect(() => {
    const burn = actions[FLAME_MODEL.clip];
    if (!burn)
      throw new Error(`Animation clip "${FLAME_MODEL.clip}" not found in ${FLAME_MODEL.url}`);
    burn.reset().play();
    return () => {
      burn.stop();
    };
  }, [actions]);

  useFrame(({ clock }) => {
    if (!light.current) return;
    const t = clock.elapsedTime;
    const flicker = 1 + 0.12 * Math.sin(t * 7.3) + 0.08 * Math.sin(t * 13.1 + 1.7);
    light.current.intensity = LIGHT_INTENSITY * flicker;
  });

  return (
    <group position={[CAMPFIRE_POSITION.x, 0, CAMPFIRE_POSITION.z]}>
      <group ref={root} position-y={FLAME_HEIGHT} scale={FLAME_MODEL.scale}>
        <primitive object={flame} />
      </group>
      <pointLight
        ref={light}
        position-y={LIGHT_HEIGHT}
        color="#ffa64d"
        intensity={LIGHT_INTENSITY}
        distance={9}
        decay={1.6}
      />
    </group>
  );
}
