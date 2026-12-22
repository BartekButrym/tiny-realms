import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import { OrthographicCamera } from 'three';
import type { Bounds, Vec2 } from '@tiny-realms/engine';
import { clampToBounds, dampVec2 } from '../../game/motion/smoothing';
import { CAMERA_DISTANCE, CAMERA_OFFSET } from './cameraView';

/** Further away than this the hero has not walked: they woke up somewhere else. */
const SNAP_DISTANCE = 12;

type Props = {
  /** Returns the ground point to follow (read every frame, e.g. the hero position). */
  readonly follow: () => Vec2;
  /** Approximate number of world units visible vertically. */
  readonly viewHeight: number;
  /** The followed point is clamped to this area, so the view never runs off the map. */
  readonly bounds: Bounds;
  /** How tightly the camera follows (1/s); lower is smoother and lags more. */
  readonly sharpness: number;
};

/**
 * Fixed isometric orthographic camera (no rotation, no free zoom) that smoothly follows a
 * point on the ground. It looks from +X/+Z towards -X/-Z; the keyboard mapping in
 * game/input/movementInput.ts relies on that direction. The zoom follows the viewport size
 * so the same area of the map is visible on every screen.
 */
export function IsometricCamera({ follow, viewHeight, bounds, sharpness }: Props) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const focus = useRef<Vec2 | null>(null);

  useLayoutEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return;
    camera.near = 1;
    camera.far = CAMERA_DISTANCE * 3;
    camera.zoom = size.height / viewHeight;
    camera.updateProjectionMatrix();
  }, [camera, size.height, viewHeight]);

  useFrame((_, delta) => {
    const target = clampToBounds(follow(), bounds);
    // Snap on the first frame, then glide.
    const from = focus.current;
    const near = from && Math.hypot(target.x - from.x, target.z - from.z) <= SNAP_DISTANCE;
    const next = near ? dampVec2(from, target, sharpness, delta) : target;
    focus.current = next;
    camera.position.set(next.x + CAMERA_OFFSET, CAMERA_OFFSET, next.z + CAMERA_OFFSET);
    camera.lookAt(next.x, 0, next.z);
  });

  return null;
}
