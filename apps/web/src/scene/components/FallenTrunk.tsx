import { useGLTF } from '@react-three/drei';
import { useMemo } from 'react';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { FALLEN_TRUNK } from '../../game/world/gloomfen';
import { NATURE_MODELS } from '../assets/natureModels';

/** A dead tree with a thick, bare trunk: 7.1 units high, the lowest branches at 2.4. */
const TREE = 'DeadTree_10';
/** The trunk has sunk a little into the ground. */
const HEIGHT = 0.16;

/** The tree lying across Mira's island. Its lowest branch, along the model's -X, points up. */
export function FallenTrunk() {
  const { scene } = useGLTF(NATURE_MODELS.deadTreesB.url);
  const tree = useMemo(() => {
    const node = scene.getObjectByName(TREE);
    if (!node) throw new Error(`Node "${TREE}" not found in model`);
    const copy = node.clone();
    const { roots, direction } = FALLEN_TRUNK;
    const down = new Vector3(0, -1, 0);
    const along = new Vector3(direction.x, 0, direction.z);
    const lying = new Quaternion().setFromRotationMatrix(
      new Matrix4().makeBasis(down, along, down.clone().cross(along)),
    );
    copy.quaternion.premultiply(lying);
    copy.position.set(roots.x, HEIGHT, roots.z);
    copy.traverse((child) => {
      child.castShadow = true;
      child.receiveShadow = true;
    });
    return copy;
  }, [scene]);
  return <primitive object={tree} name="fallen-trunk" />;
}
