import { Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D } from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/** Dark monsters would be lost in the fog of the fen and in the mine without some light of their own. */
const MONSTER_GLOW = 0.35;

/** The monster pack takes no light at all: its models would look pasted onto the scene. */
function litCopy(material: unknown): MeshStandardMaterial | null {
  if (material instanceof MeshStandardMaterial) return material.clone();
  if (!(material instanceof MeshBasicMaterial)) return null;
  const { name, map, color } = material;
  return new MeshStandardMaterial({
    name,
    map,
    color,
    emissive: '#ffffff',
    emissiveMap: map,
    emissiveIntensity: MONSTER_GLOW,
  });
}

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
      const copy = litCopy(material);
      if (!copy) return material;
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
