import { useGLTF } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import { PROP_MODEL_URLS } from '../assets/propModels';
import { disposeModelMaterials, prepareModel } from '../assets/prepareModel';
import { PROP_PLACEMENTS, type PropPlacement } from '../forest/props';
import { Campfire } from './Campfire';

for (const url of Object.values(PROP_MODEL_URLS)) {
  useGLTF.preload(url);
}

function Prop({ placement }: { readonly placement: PropPlacement }) {
  const { scene } = useGLTF(PROP_MODEL_URLS[placement.prop]);
  const model = useMemo(() => {
    const prepared = prepareModel(scene);
    // Flat floor tiles only catch shadows; casting them would only cost.
    if (placement.prop === 'floor') prepared.traverse((child) => (child.castShadow = false));
    prepared.traverse((child) => (child.receiveShadow = true));
    return prepared;
  }, [scene, placement.prop]);

  useEffect(() => () => disposeModelMaterials(model), [model]);

  return (
    <primitive
      object={model}
      position={[placement.x, 0, placement.z]}
      rotation-y={placement.rotation}
      scale={placement.scale}
    />
  );
}

/** The camp and the ruins (GDD 2.4); where they stand and block lives in `forest/props.ts`. */
export function Props() {
  return (
    <>
      {PROP_PLACEMENTS.map((placement, index) => (
        <Prop key={`${placement.prop}-${index}`} placement={placement} />
      ))}
      <Campfire />
    </>
  );
}
