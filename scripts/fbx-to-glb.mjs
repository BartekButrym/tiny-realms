/**
 * Converts static FBX models (without textures) to GLB with the FBX loader of Three.js, for
 * packs that ship no glTF. `@gltf-transform/cli` cannot read FBX, and Blender is not needed.
 *
 *   node scripts/fbx-to-glb.mjs <output folder> <file.fbx> [more files...]
 *
 * Merge the materials afterwards (see docs/ASSET_CREDITS.md): palette, join, weld.
 */
import { Buffer } from 'node:buffer';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { LinearSRGBColorSpace, MeshStandardMaterial } from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

// The exporter reads its own blobs back with the browser's FileReader, which Node lacks.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    void blob.arrayBuffer().then((buffer) => {
      this.result = buffer;
      this.onloadend?.();
    });
  }
};

/** Blender writes linear colours to FBX, but the loader takes them for sRGB: undo that. */
function toStandard(material) {
  const { r, g, b } = material.color.clone().convertLinearToSRGB();
  const standard = new MeshStandardMaterial({
    name: material.name,
    roughness: 1,
    metalness: 0,
    side: material.side,
  });
  standard.color.setRGB(r, g, b, LinearSRGBColorSpace);
  return standard;
}

async function convert(file, outputFolder) {
  const bytes = await readFile(file);
  const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const model = new FBXLoader().parse(data, '');
  model.traverse((child) => {
    if (!child.isMesh) return;
    child.material = Array.isArray(child.material)
      ? child.material.map(toStandard)
      : toStandard(child.material);
    // Leftovers of the modelling tool; they would only stop the parts from being joined.
    for (const name of ['color', 'uv', 'uv1']) child.geometry.deleteAttribute(name);
  });
  const glb = await new GLTFExporter().parseAsync(model, { binary: true });
  const target = path.join(outputFolder, `${path.basename(file, path.extname(file))}.glb`);
  await writeFile(target, Buffer.from(glb));
  console.log(target);
}

const [outputFolder, ...files] = process.argv.slice(2);
if (!outputFolder || files.length === 0) {
  console.error('Usage: node scripts/fbx-to-glb.mjs <output folder> <file.fbx> [more files...]');
  process.exit(1);
}
for (const file of files) await convert(file, outputFolder);
