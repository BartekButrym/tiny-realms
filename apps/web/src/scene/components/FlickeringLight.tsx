import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { PointLight } from 'three';
import type { Vec2 } from '@tiny-realms/engine';

type Props = {
  readonly at?: Vec2;
  readonly height: number;
  readonly color: string;
  readonly intensity: number;
  /** Nothing further away than this is lit. */
  readonly distance: number;
};

const ORIGIN: Vec2 = { x: 0, z: 0 };

/**
 * The light of a fire: one point light without shadows. The flicker is a sum of slow sines, so it
 * breathes rather than strobes. There is at most one of these per place, and it has to be there
 * from the start: the number of lights is part of every shader.
 */
export function FlickeringLight({ at = ORIGIN, height, color, intensity, distance }: Props) {
  const light = useRef<PointLight>(null);

  useFrame(({ clock }) => {
    if (!light.current) return;
    const t = clock.elapsedTime;
    const flicker = 1 + 0.12 * Math.sin(t * 7.3) + 0.08 * Math.sin(t * 13.1 + 1.7);
    light.current.intensity = intensity * flicker;
  });

  return (
    <pointLight
      ref={light}
      position={[at.x, height, at.z]}
      color={color}
      intensity={intensity}
      distance={distance}
      decay={1.6}
    />
  );
}
