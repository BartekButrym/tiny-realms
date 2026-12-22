import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Object3D, OrthographicCamera, Vector3, type DirectionalLight } from 'three';
import { cameraFocus } from './cameraView';

const SHADOW_MAP_SIZE = 2048;
/** Half the side of the shadowed square; a very wide window needs more. */
const MIN_SHADOW_EXTENT = 22;
/** Shadows of trees just outside the screen still fall into it. */
const SHADOW_MARGIN = 5;
/** From the lit point towards the sun. */
const SUN_OFFSET = new Vector3(16, 26, 6);

/** The axes of the shadow map in the world: the sun always shines from the same direction. */
const SHADOW_AXES = (() => {
  const forward = SUN_OFFSET.clone().normalize();
  const right = new Vector3(0, 1, 0).cross(forward).normalize();
  return { right, up: forward.clone().cross(right) };
})();

/**
 * Stylized fantasy lighting:
 * - warm low sun with soft shadows (one shadow-casting light only),
 * - cool sky / dark forest-floor hemisphere fill,
 * - the warm glow of the clearing comes from the campfire (`Campfire`).
 *
 * The shadowed area moves with the view. It moves in whole texels of the shadow map: the edges
 * of the shadows would otherwise shimmer while the hero walks.
 */
export function SceneLighting() {
  const sun = useRef<DirectionalLight>(null);
  const target = useMemo(() => new Object3D(), []);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const extent = useRef(MIN_SHADOW_EXTENT);
  const center = useMemo(() => new Vector3(), []);

  useEffect(() => {
    if (sun.current) sun.current.target = target;
  }, [target]);

  useFrame(() => {
    const light = sun.current;
    if (!light || !(camera instanceof OrthographicCamera)) return;
    // Half of the screen's diagonal on the ground, where its height is √3 times longer.
    const halfWidth = size.width / 2 / camera.zoom;
    const halfDepth = (size.height / 2 / camera.zoom) * Math.sqrt(3);
    const needed = Math.max(
      MIN_SHADOW_EXTENT,
      Math.ceil(Math.hypot(halfWidth, halfDepth) + SHADOW_MARGIN),
    );
    if (needed !== extent.current) {
      extent.current = needed;
      setShadowExtent(light, needed);
    }

    const texel = (2 * extent.current) / SHADOW_MAP_SIZE;
    const focus = cameraFocus(camera);
    center.set(focus.x, 0, focus.z);
    for (const axis of [SHADOW_AXES.right, SHADOW_AXES.up]) {
      const along = center.dot(axis);
      center.addScaledVector(axis, Math.round(along / texel) * texel - along);
    }
    target.position.copy(center);
    light.position.copy(center).add(SUN_OFFSET);
  });

  useLayoutEffect(() => {
    if (sun.current) setShadowExtent(sun.current, extent.current);
  }, []);

  return (
    <>
      <hemisphereLight args={['#a9c4e6', '#26301f', 1.1]} />
      <directionalLight
        ref={sun}
        color="#ffe9c8"
        intensity={2.1}
        castShadow
        shadow-mapSize={[SHADOW_MAP_SIZE, SHADOW_MAP_SIZE]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <primitive object={target} />
    </>
  );
}

function setShadowExtent(light: DirectionalLight, extent: number): void {
  const shadowCamera = light.shadow.camera;
  shadowCamera.left = -extent;
  shadowCamera.right = extent;
  shadowCamera.top = extent;
  shadowCamera.bottom = -extent;
  shadowCamera.near = 1;
  shadowCamera.far = 80;
  shadowCamera.updateProjectionMatrix();
}
