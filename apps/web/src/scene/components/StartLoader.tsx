import { Loader } from '@react-three/drei';
import { useEffect, useState } from 'react';

/** Long enough for the loading bar to fade out. */
const FADE_MS = 1000;

/** Rendered inside the scene's `Suspense`: reports that everything around it has loaded. */
export function SceneReady({ onReady }: { readonly onReady: () => void }) {
  useEffect(onReady, [onReady]);
  return null;
}

/**
 * The loading bar at the start of the game only. It covers the whole screen and would otherwise
 * come back in the middle of a walk, when the models of a place are loaded.
 */
export function StartLoader({ ready }: { readonly ready: boolean }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => setDone(true), FADE_MS);
    return () => clearTimeout(timer);
  }, [ready]);
  return done ? null : <Loader />;
}
