import { useAnimations, useGLTF } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import type { Group } from 'three';
import { FLAME_MODEL } from '../assets/propModels';
import { disposeModelMaterials, prepareModel } from '../assets/prepareModel';
import { CAMPFIRE_POSITION } from '../forest/props';
import { FlickeringLight } from './FlickeringLight';

useGLTF.preload(FLAME_MODEL.url);

/** Height of the flames over the logs, and of the light that warms the clearing. */
const FLAME_HEIGHT = 0.18;
const LIGHT_HEIGHT = 1.2;
const LIGHT_INTENSITY = 16;

/**
 * The flames over the campfire and their flickering warm light, which lights the clearing.
 */
export function Campfire() {
  const { scene, animations } = useGLTF(FLAME_MODEL.url);
  const flame = useMemo(() => {
    const prepared = prepareModel(scene);
    prepared.traverse((child) => (child.castShadow = false));
    return prepared;
  }, [scene]);
  const root = useRef<Group>(null);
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

  return (
    <group position={[CAMPFIRE_POSITION.x, 0, CAMPFIRE_POSITION.z]}>
      <group ref={root} position-y={FLAME_HEIGHT} scale={FLAME_MODEL.scale}>
        <primitive object={flame} />
      </group>
      <FlickeringLight
        height={LIGHT_HEIGHT}
        color="#ffa64d"
        intensity={LIGHT_INTENSITY}
        distance={9}
      />
    </group>
  );
}
