import { Loader } from '@react-three/drei';
import { Canvas, type RootState } from '@react-three/fiber';
import { Suspense } from 'react';
import { ForestScene } from './ForestScene';
import { IsometricCamera } from './components/IsometricCamera';
import { SceneLighting } from './components/SceneLighting';

const FOG_COLOR = '#1b2620';

/** Camera framing: between the clearing and the future ruins site. */
const CAMERA_TARGET = [-1.5, 0, -1.5] as const;
const VIEW_HEIGHT = 21;

/** Dev-only handle for inspecting render statistics from the browser console. */
function exposeDebugHandle(state: RootState): void {
  if (import.meta.env.DEV) {
    Object.assign(window, {
      __tinyRealms: { gl: state.gl, scene: state.scene, camera: state.camera },
    });
  }
}

/**
 * Main 3D canvas. The scene is static in Stage 1, so it renders on demand
 * (only when something changes) instead of every frame.
 */
export function GameCanvas() {
  return (
    <>
      <Canvas
        orthographic
        // PCF filtering (PCFSoftShadowMap was removed from recent Three.js releases).
        shadows="percentage"
        frameloop="demand"
        dpr={[1, 1.5]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={exposeDebugHandle}
      >
        <color attach="background" args={[FOG_COLOR]} />
        <fog attach="fog" args={[FOG_COLOR, 44, 72]} />
        <IsometricCamera target={CAMERA_TARGET} viewHeight={VIEW_HEIGHT} />
        <SceneLighting />
        <Suspense fallback={null}>
          <ForestScene />
        </Suspense>
      </Canvas>
      <Loader />
    </>
  );
}
