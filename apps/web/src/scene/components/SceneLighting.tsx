import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  Color,
  Fog,
  Object3D,
  OrthographicCamera,
  Vector3,
  type DirectionalLight,
  type HemisphereLight,
} from 'three';
import type { Vec2 } from '@tiny-realms/engine';
import { MOODS, moodShares, type Mood, type MoodId } from '../../game/world/mood';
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

type MoodColor = 'fog' | 'sky' | 'bounce' | 'sun';
type MoodNumber = 'fogNear' | 'fogFar' | 'skyIntensity' | 'sunIntensity';

const START = MOODS.forgotten_forest;

/** The moods with their colours ready to be mixed. */
const PALETTES = (Object.entries(MOODS) as [MoodId, Mood][]).map(([id, mood]) => ({
  id,
  mood,
  colors: {
    fog: new Color(mood.fog),
    sky: new Color(mood.sky),
    bounce: new Color(mood.bounce),
    sun: new Color(mood.sun),
  } satisfies Record<MoodColor, Color>,
}));

/** Mixes the moods found at a point into the lights and the fog. Allocates next to nothing. */
function applyMood(p: Vec2, hemisphere: HemisphereLight, sun: DirectionalLight, fog: Fog): void {
  const shares = moodShares(p);
  const mixColor = (target: Color, key: MoodColor) => {
    target.setRGB(0, 0, 0);
    for (const { id, colors } of PALETTES) {
      const { r, g, b } = colors[key];
      target.r += r * shares[id];
      target.g += g * shares[id];
      target.b += b * shares[id];
    }
  };
  const mix = (key: MoodNumber) =>
    PALETTES.reduce((sum, { id, mood }) => sum + mood[key] * shares[id], 0);
  mixColor(fog.color, 'fog');
  mixColor(hemisphere.color, 'sky');
  mixColor(hemisphere.groundColor, 'bounce');
  mixColor(sun.color, 'sun');
  fog.near = mix('fogNear');
  fog.far = mix('fogFar');
  hemisphere.intensity = mix('skyIntensity');
  sun.intensity = mix('sunIntensity');
}

/**
 * Stylized fantasy lighting:
 * - warm low sun with soft shadows (one shadow-casting light only),
 * - cool sky / dark forest-floor hemisphere fill,
 * - the warm glow of the clearing comes from the campfire (`Campfire`),
 * - the colours and the fog are those of the region in view (`game/world/mood.ts`); they follow
 *   the camera, which glides after the hero, so they never jump.
 *
 * The shadowed area moves with the view. It moves in whole texels of the shadow map: the edges
 * of the shadows would otherwise shimmer while the hero walks.
 */
export function SceneLighting() {
  const sun = useRef<DirectionalLight>(null);
  const hemisphere = useRef<HemisphereLight>(null);
  const fog = useMemo(() => new Fog(START.fog, START.fogNear, START.fogFar), []);
  const mooded = useRef<Vec2 | null>(null);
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
    const last = mooded.current;
    if (hemisphere.current && (last?.x !== focus.x || last.z !== focus.z)) {
      mooded.current = focus;
      applyMood(focus, hemisphere.current, light, fog);
    }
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
      <primitive attach="fog" object={fog} />
      {/* The same colour object: what lies behind the world is always the colour of the fog. */}
      <primitive attach="background" object={fog.color} />
      <hemisphereLight ref={hemisphere} args={[START.sky, START.bounce, START.skyIntensity]} />
      <directionalLight
        ref={sun}
        color={START.sun}
        intensity={START.sunIntensity}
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
