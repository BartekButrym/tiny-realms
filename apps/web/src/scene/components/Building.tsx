import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { MathUtils, Mesh, MeshStandardMaterial } from 'three';
import { isHiddenBy } from '../../game/world/occlusion';
import type { PlacePlacement } from '../../game/world/placeModels';
import { useGameStore } from '../../store/gameStore';
import { PLACE_MODELS } from '../assets/placeModels';
import { disposeModelMaterials, prepareModel } from '../assets/prepareModel';

/**
 * What is left of a building that stands between the camera and the hero. Low, because the
 * hero is seen through several layers of it: both slopes of the roof, walls and beams.
 */
const FADED_OPACITY = 0.12;
/** How quickly it fades (1/s): done in about a third of a second. */
const FADE_SHARPNESS = 9;

/**
 * A building, or another model tall enough to hide the hero. While it does, it turns
 * see-through; its shadow stays. Every building has its own material, so each fades alone.
 */
export function Building({ placement }: { readonly placement: PlacePlacement }) {
  const { url, scale, y = 0 } = PLACE_MODELS[placement.model];
  const { scene } = useGLTF(url);
  const { model, materials } = useMemo(() => {
    const prepared = prepareModel(scene);
    const own: MeshStandardMaterial[] = [];
    prepared.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      child.receiveShadow = true;
      if (child.material instanceof MeshStandardMaterial) {
        // Always in the transparent pass: switching would compile a new shader mid-walk.
        child.material.transparent = true;
        own.push(child.material);
      }
    });
    return { model: prepared, materials: own };
  }, [scene]);
  const opacity = useRef(1);

  useEffect(() => () => disposeModelMaterials(model), [model]);

  useFrame((_, delta) => {
    const hidden = isHiddenBy(placement, useGameStore.getState().player.position);
    const target = hidden ? FADED_OPACITY : 1;
    if (opacity.current === target) return;
    const next = MathUtils.damp(opacity.current, target, FADE_SHARPNESS, delta);
    opacity.current = Math.abs(next - target) < 0.005 ? target : next;
    for (const material of materials) material.opacity = opacity.current;
  });

  return (
    <primitive
      object={model}
      name={`building:${placement.model}`}
      position={[placement.x, y, placement.z]}
      rotation-y={placement.rotation}
      scale={scale}
    />
  );
}
