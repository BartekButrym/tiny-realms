import { useGLTF } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import type { ForestInteractable } from '../../game/interactables';
import { disposeModelMaterials, prepareModel } from '../assets/prepareModel';
import type { PropModel } from '../assets/propModels';

type Props = {
  readonly model: PropModel;
  readonly object: ForestInteractable;
};

/** A closed chest at its map position. Opening (lid animation, loot) comes with the inventory. */
export function Chest({ model, object }: Props) {
  const { scene } = useGLTF(model.url);
  const chest = useMemo(() => prepareModel(scene), [scene]);

  useEffect(() => () => disposeModelMaterials(chest), [chest]);

  return (
    <primitive
      object={chest}
      name={object.id}
      position={[object.position.x, 0, object.position.z]}
      rotation-y={object.facing}
      scale={model.scale}
    />
  );
}
