import { BufferAttribute, Color, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Paints a whole geometry in one colour, as vertex colours. */
export function painted(geometry: BufferGeometry, color: string, shade = 1): BufferGeometry {
  const { r, g, b } = new Color(color).multiplyScalar(shade);
  const { count } = geometry.getAttribute('position');
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) colors.set([r, g, b], i * 3);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

/** Joins simple shapes into one geometry, so they are drawn together. The parts are used up. */
export function joined(parts: readonly BufferGeometry[]): BufferGeometry {
  const geometry = mergeGeometries([...parts]);
  for (const part of parts) part.dispose();
  return geometry;
}
