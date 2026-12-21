import { useGLTF } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import {
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';
import type { Placement } from '../forest/layout';
import type { ModelSource } from '../assets/natureModels';

type Props = {
  readonly source: ModelSource;
  readonly placements: readonly Placement[];
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
};

type VariantPart = { geometry: BufferGeometry; material: Material };

/**
 * Adapts a model material to the stylized, many-instance scene:
 * - alpha-blended (or cut-out) foliage becomes alpha-tested: no sorting artefacts, correct
 *   depth and shadows, and much cheaper to render;
 * - surfaces are fully matte, which suits the low-poly look and avoids specular hot spots.
 */
function prepareMaterial(material: Material, source: ModelSource): void {
  if (material.transparent || source.alphaTest) {
    material.transparent = false;
    material.alphaTest = 0.5;
    material.depthWrite = true;
  }
  if (material instanceof MeshStandardMaterial) {
    material.roughness = 1;
    material.metalness = 0;
    const tint = source.tints?.[material.name];
    if (tint) material.color.set(tint);
  }
  material.needsUpdate = true;
}

/**
 * Extracts one variant node from a bundle GLB. The node's rotation and scale are baked into
 * a cloned geometry; its translation (the variant's position in the bundle) is dropped.
 */
function extractVariant(scene: Object3D, nodeName: string, source: ModelSource): VariantPart[] {
  const node = scene.getObjectByName(nodeName);
  if (!node) {
    throw new Error(`Node "${nodeName}" not found in model`);
  }
  node.updateMatrixWorld(true);
  const nodeTransform = new Matrix4().compose(new Vector3(), node.quaternion, node.scale);
  const nodeWorldInverse = node.matrixWorld.clone().invert();

  const parts: VariantPart[] = [];
  node.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    const material = child.material as Material | Material[];
    if (Array.isArray(material)) {
      throw new Error(`Multi-material mesh "${child.name}" is not supported`);
    }
    prepareMaterial(material, source);
    const childLocal = nodeWorldInverse.clone().multiply(child.matrixWorld);
    const geometry = (child.geometry as BufferGeometry).clone();
    geometry.applyMatrix4(nodeTransform.clone().multiply(childLocal));
    parts.push({ geometry, material });
  });
  return parts;
}

/** Renders every placement of a model as GPU instances: one draw call per variant part. */
export function InstancedModel({
  source,
  placements,
  castShadow = true,
  receiveShadow = false,
}: Props) {
  const { scene } = useGLTF(source.url);

  const meshes = useMemo(() => {
    const matrix = new Matrix4();
    const rotation = new Quaternion();
    const up = new Vector3(0, 1, 0);
    const position = new Vector3();
    const scale = new Vector3();
    const color = new Color();
    const result: InstancedMesh[] = [];

    source.nodes.forEach((nodeName, variant) => {
      const instances = placements.filter((p) => p.variant === variant);
      if (instances.length === 0) return;

      for (const part of extractVariant(scene, nodeName, source)) {
        const mesh = new InstancedMesh(part.geometry, part.material, instances.length);
        mesh.name = `${nodeName}:instances`;
        instances.forEach((p, index) => {
          position.set(p.x, 0, p.z);
          rotation.setFromAxisAngle(up, p.rotationY);
          scale.setScalar(p.scale);
          mesh.setMatrixAt(index, matrix.compose(position, rotation, scale));
          mesh.setColorAt(index, color.setScalar(p.shade));
        });
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
        mesh.computeBoundingSphere();
        result.push(mesh);
      }
    });
    return result;
  }, [scene, source, placements, castShadow, receiveShadow]);

  useEffect(
    () => () => {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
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
