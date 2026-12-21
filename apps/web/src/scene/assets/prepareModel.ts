import { Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * Clones a cached glTF scene (skeleton included, so each copy animates on its own), turns on
 * shadows and gives it its own matte materials, so overrides never leak into the cache.
 *
 * @param materialColors base colour overrides per material name.
 */
export function prepareModel(
  source: Object3D,
  materialColors?: Readonly<Record<string, string>>,
): Object3D {
  const model = cloneSkinned(source);
  model.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    child.castShadow = true;
    const materials: unknown[] = Array.isArray(child.material) ? child.material : [child.material];
    const prepared = materials.map((material) => {
      if (!(material instanceof MeshStandardMaterial)) return material;
      const copy = material.clone();
      copy.roughness = 1;
      copy.metalness = 0;
      const color = materialColors?.[copy.name];
      if (color) copy.color.set(color);
      return copy;
    });
    child.material = Array.isArray(child.material) ? prepared : prepared[0];
  });
  return model;
}

/** Disposes the materials created by `prepareModel` (geometry and textures stay cached). */
export function disposeModelMaterials(model: Object3D): void {
  model.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    const materials: unknown[] = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      if (material instanceof MeshStandardMaterial) material.dispose();
    }
  });
}
