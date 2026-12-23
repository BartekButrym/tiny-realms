import type { RootState } from '@react-three/fiber';
import { useGameStore } from '../store/gameStore';
import { bridgeSwitchAtStart, setBridge } from './bridgeSwitch';

/**
 * The shortcuts of a development build: `window.__tinyRealms` for looking at the scene and the game
 * from the browser console, and the switch of the bridge. Only ever imported behind
 * `import.meta.env.DEV`, so a production build does not contain this folder (tested in
 * `tests/integration/productionBuild.test.ts`).
 */
export function installDevTools(state: RootState): void {
  Object.assign(window, {
    __tinyRealms: {
      gl: state.gl,
      scene: state.scene,
      camera: state.camera,
      game: useGameStore,
      setBridge,
      // Live R3F state (frameloop, advance) for stepping frames deterministically.
      r3f: state.get,
    },
  });
  const bridge = bridgeSwitchAtStart(window.location.search);
  if (bridge !== null) setBridge(bridge);
}
