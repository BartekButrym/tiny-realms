import { useGLTF } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import {
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
} from 'three';
import {
  PLACE_MODEL_SHAPES,
  type PlaceModelId,
  type PlacePlacement,
} from '../../game/world/placeModels';
import { PLACE_MODELS } from '../assets/placeModels';
import { Building } from './Building';

const UP = new Vector3(0, 1, 0);

/** All copies of one low prop in a place, as one draw call. */
function PropInstances({
  model,
  placements,
}: {
  readonly model: PlaceModelId;
  readonly placements: readonly PlacePlacement[];
}) {
  const { url, scale, y = 0, glow = 0 } = PLACE_MODELS[model];
  const { scene } = useGLTF(url);

  const meshes = useMemo(() => {
    const result: InstancedMesh<BufferGeometry, MeshStandardMaterial>[] = [];
    scene.updateMatrixWorld(true);
    scene.traverse((child) => {
      if (!(child instanceof Mesh) || !(child.material instanceof MeshStandardMaterial)) return;
      const material = child.material.clone();
      material.roughness = 1;
      material.metalness = 0;
      if (glow > 0) {
        material.emissive.set('#ffffff');
        material.emissiveMap = material.map;
        material.emissiveIntensity = glow;
      }
      const mesh = new InstancedMesh(child.geometry as BufferGeometry, material, placements.length);
      placements.forEach((p, index) => {
        const matrix = new Matrix4().compose(
          new Vector3(p.x, y, p.z),
          new Quaternion().setFromAxisAngle(UP, p.rotation),
          new Vector3(scale, scale, scale),
        );
        mesh.setMatrixAt(index, matrix.multiply(child.matrixWorld));
      });
      mesh.name = `props:${model}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      result.push(mesh);
    });
    return result;
  }, [scene, model, placements, scale, y, glow]);

  useEffect(
    () => () => {
      for (const mesh of meshes) {
        mesh.material.dispose();
        mesh.dispose();
      }
    },
    [meshes],
  );

  return (
    <>
      {meshes.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
    </>
  );
}

/** Draws placed models: tall ones one by one, as they may have to fade, the rest as instances. */
export function PlaceProps({ placements }: { readonly placements: readonly PlacePlacement[] }) {
  const { tall, low } = useMemo(() => {
    const groups = new Map<PlaceModelId, PlacePlacement[]>();
    const single: PlacePlacement[] = [];
    for (const placement of placements) {
      if (PLACE_MODEL_SHAPES[placement.model].storeys) {
        single.push(placement);
        continue;
      }
      const group = groups.get(placement.model);
      if (group) group.push(placement);
      else groups.set(placement.model, [placement]);
    }
    return { tall: single, low: [...groups] };
  }, [placements]);

  return (
    <>
      {tall.map((placement) => (
        <Building key={`${placement.model}-${placement.x}-${placement.z}`} placement={placement} />
      ))}
      {low.map(([model, group]) => (
        <PropInstances key={model} model={model} placements={group} />
      ))}
    </>
  );
}
