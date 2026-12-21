import { useLayoutEffect, useRef } from 'react';
import type { DirectionalLight } from 'three';
import { CLEARING, FOREST_HALF_SIZE } from '../forest/layout';

const SHADOW_EXTENT = FOREST_HALF_SIZE + 2;

/**
 * Stylized fantasy lighting:
 * - warm low sun with soft shadows (one shadow-casting light only),
 * - cool sky / dark forest-floor hemisphere fill,
 * - warm glow over the clearing (future campfire spot), no shadows for performance.
 */
export function SceneLighting() {
  const sun = useRef<DirectionalLight>(null);

  useLayoutEffect(() => {
    const light = sun.current;
    if (!light) return;
    const shadowCamera = light.shadow.camera;
    shadowCamera.left = -SHADOW_EXTENT;
    shadowCamera.right = SHADOW_EXTENT;
    shadowCamera.top = SHADOW_EXTENT;
    shadowCamera.bottom = -SHADOW_EXTENT;
    shadowCamera.near = 1;
    shadowCamera.far = 80;
    shadowCamera.updateProjectionMatrix();
  }, []);

  return (
    <>
      <hemisphereLight args={['#a9c4e6', '#26301f', 1.1]} />
      <directionalLight
        ref={sun}
        position={[16, 26, 6]}
        color="#ffe9c8"
        intensity={2.1}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <pointLight
        position={[CLEARING.center.x, 2.4, CLEARING.center.z]}
        color="#ffae55"
        intensity={18}
        distance={9}
        decay={1.6}
      />
    </>
  );
}
