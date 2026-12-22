import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import {
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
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
import { groupByChunk } from '../../game/world/chunks';
import type { ChunkView } from './visibleChunks';

type Props = {
  readonly source: ModelSource;
  readonly placements: readonly Placement[];
  /** Which chunks of the world to draw at the moment. */
  readonly view: RefObject<ChunkView>;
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

/** All instances of one variant, and the meshes (one per part) that draw the visible ones. */
type VariantInstances = {
  readonly meshes: readonly InstancedMesh[];
  /** Instances sorted by chunk; `starts` as in `groupByChunk`. */
  readonly starts: readonly number[];
  readonly matrices: Float32Array;
  readonly colors: Float32Array;
  /** What the GPU draws, shared by the parts: the instances of the visible chunks, packed. */
  readonly shownMatrices: InstancedBufferAttribute;
  readonly shownColors: InstancedBufferAttribute;
};

const MATRIX_SIZE = 16;
const COLOR_SIZE = 3;

function createVariant(
  parts: readonly VariantPart[],
  placements: readonly Placement[],
  name: string,
): VariantInstances {
  const { items, starts } = groupByChunk(placements);
  const matrices = new Float32Array(items.length * MATRIX_SIZE);
  const colors = new Float32Array(items.length * COLOR_SIZE);
  const matrix = new Matrix4();
  const rotation = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const position = new Vector3();
  const scale = new Vector3();
  const color = new Color();
  items.forEach((p, index) => {
    position.set(p.x, 0, p.z);
    rotation.setFromAxisAngle(up, p.rotationY);
    scale.setScalar(p.scale);
    matrix.compose(position, rotation, scale).toArray(matrices, index * MATRIX_SIZE);
    color.setScalar(p.shade).toArray(colors, index * COLOR_SIZE);
  });

  const shownMatrices = new InstancedBufferAttribute(
    new Float32Array(matrices.length),
    MATRIX_SIZE,
  ).setUsage(DynamicDrawUsage);
  const shownColors = new InstancedBufferAttribute(
    new Float32Array(colors.length),
    COLOR_SIZE,
  ).setUsage(DynamicDrawUsage);
  const meshes = parts.map(({ geometry, material }) => {
    const mesh = new InstancedMesh(geometry, material, 0);
    mesh.name = `${name}:instances`;
    mesh.instanceMatrix = shownMatrices;
    mesh.instanceColor = shownColors;
    mesh.visible = false;
    // The chunks already follow the camera, and a sphere around them would always be in view.
    mesh.frustumCulled = false;
    return mesh;
  });
  return { meshes, starts, matrices, colors, shownMatrices, shownColors };
}

/** Packs the instances of the given chunks into the GPU buffers. */
function showChunks(variant: VariantInstances, chunks: readonly number[]): void {
  const { meshes, starts, matrices, colors, shownMatrices, shownColors } = variant;
  let count = 0;
  for (const chunk of chunks) {
    const start = starts[chunk] ?? 0;
    const end = starts[chunk + 1] ?? start;
    if (start === end) continue;
    shownMatrices.array.set(
      matrices.subarray(start * MATRIX_SIZE, end * MATRIX_SIZE),
      count * MATRIX_SIZE,
    );
    shownColors.array.set(
      colors.subarray(start * COLOR_SIZE, end * COLOR_SIZE),
      count * COLOR_SIZE,
    );
    count += end - start;
  }
  for (const mesh of meshes) {
    mesh.count = count;
    mesh.visible = count > 0;
  }
  if (count === 0) return;
  for (const attribute of [shownMatrices, shownColors]) {
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, count * attribute.itemSize);
    attribute.needsUpdate = true;
  }
}

/**
 * Renders the placements of a model near the camera as GPU instances: one draw call per
 * variant part, however large the world is. The meshes stay; when the visible chunks change,
 * their instances are replaced.
 */
export function InstancedModel({
  source,
  placements,
  view,
  castShadow = true,
  receiveShadow = false,
}: Props) {
  const { scene } = useGLTF(source.url);
  const gl = useThree((state) => state.gl);
  const shownVersion = useRef(-1);

  const variants = useMemo(
    () =>
      source.nodes.flatMap((nodeName, index) => {
        const instances = placements.filter((p) => p.variant === index);
        if (instances.length === 0) return [];
        const variant = createVariant(extractVariant(scene, nodeName, source), instances, nodeName);
        for (const mesh of variant.meshes) {
          mesh.castShadow = castShadow;
          mesh.receiveShadow = receiveShadow;
        }
        return [variant];
      }),
    [scene, source, placements, castShadow, receiveShadow],
  );

  useEffect(() => {
    shownVersion.current = -1;
    // Upload the textures now: a region's trees would otherwise stall the frame that first
    // shows them.
    for (const mesh of variants.flatMap((variant) => variant.meshes)) {
      const { material } = mesh;
      if (material instanceof MeshStandardMaterial && material.map) gl.initTexture(material.map);
    }
    return () => {
      for (const mesh of variants.flatMap((variant) => variant.meshes)) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
    };
  }, [variants, gl]);

  useFrame(() => {
    const { chunks, version } = view.current;
    if (version === shownVersion.current) return;
    shownVersion.current = version;
    for (const variant of variants) showChunks(variant, chunks);
  });

  return (
    <>
      {variants
        .flatMap((variant) => variant.meshes)
        .map((mesh) => (
          <primitive key={mesh.uuid} object={mesh} />
        ))}
    </>
  );
}
