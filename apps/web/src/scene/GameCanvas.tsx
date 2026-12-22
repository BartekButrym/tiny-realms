import { Canvas, type RootState } from '@react-three/fiber';
import { Suspense, useCallback, useState } from 'react';
import type { Bounds, Vec2 } from '@tiny-realms/engine';
import { WORLD_HALF_SIZE } from '../game/world/regions';
import { useGameStore } from '../store/gameStore';
import { ForestScene } from './ForestScene';
import { Interactables } from './Interactables';
import { IsometricCamera } from './components/IsometricCamera';
import { Player } from './components/Player';
import { PlayerController } from './components/PlayerController';
import { SceneLighting } from './components/SceneLighting';
import { SceneReady, StartLoader } from './components/StartLoader';
import { Places } from './Places';

const FOG_COLOR = '#1b2620';

/** Close enough to read the hero, far enough to see the way ahead. */
const VIEW_HEIGHT = 13;
const CAMERA_SHARPNESS = 5;
/** The camera stops before the edge of the world so the view stays inside the dressed land. */
const CAMERA_EDGE = WORLD_HALF_SIZE - 3;
const CAMERA_BOUNDS: Bounds = {
  minX: -CAMERA_EDGE,
  maxX: CAMERA_EDGE,
  minZ: -CAMERA_EDGE,
  maxZ: CAMERA_EDGE,
};

const followPlayer = (): Vec2 => useGameStore.getState().player.position;

/** Dev-only handle for inspecting render statistics and game state from the browser console. */
function exposeDebugHandle(state: RootState): void {
  if (import.meta.env.DEV) {
    Object.assign(window, {
      __tinyRealms: {
        gl: state.gl,
        scene: state.scene,
        camera: state.camera,
        game: useGameStore,
        setBridge: useGameStore.getState().setBridge,
        // Live R3F state (frameloop, advance) for stepping frames deterministically.
        r3f: state.get,
      },
    });
  }
}

/**
 * Main 3D canvas. Renders every frame: the hero is animated and the camera follows it.
 */
export function GameCanvas() {
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  return (
    <>
      <Canvas
        orthographic
        // PCF filtering (PCFSoftShadowMap was removed from recent Three.js releases).
        shadows="percentage"
        dpr={[1, 1.5]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={exposeDebugHandle}
      >
        <color attach="background" args={[FOG_COLOR]} />
        <fog attach="fog" args={[FOG_COLOR, 44, 72]} />
        <IsometricCamera
          follow={followPlayer}
          viewHeight={VIEW_HEIGHT}
          bounds={CAMERA_BOUNDS}
          sharpness={CAMERA_SHARPNESS}
        />
        <SceneLighting />
        <PlayerController />
        <Suspense fallback={null}>
          <ForestScene />
          <Interactables />
          <Player />
          <SceneReady onReady={onReady} />
        </Suspense>
        <Places />
      </Canvas>
      <StartLoader ready={ready} />
    </>
  );
}
