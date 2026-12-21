import { useThree } from '@react-three/fiber';
import { useLayoutEffect } from 'react';
import { OrthographicCamera } from 'three';

type Props = {
  /** Point on the ground the camera looks at. */
  readonly target: readonly [number, number, number];
  /** Approximate number of world units visible vertically. */
  readonly viewHeight: number;
};

/** Distance along the isometric diagonal; only affects clipping and fog, not the framing. */
const CAMERA_DISTANCE = 40;

/**
 * Fixed isometric orthographic camera (no rotation, no free zoom). The zoom follows the
 * viewport size so the same area of the map is visible on every screen.
 */
export function IsometricCamera({ target, viewHeight }: Props) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const [tx, ty, tz] = target;

  useLayoutEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return;
    const offset = CAMERA_DISTANCE / Math.sqrt(3);
    camera.position.set(tx + offset, ty + offset, tz + offset);
    camera.near = 1;
    camera.far = CAMERA_DISTANCE * 3;
    camera.zoom = size.height / viewHeight;
    camera.lookAt(tx, ty, tz);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.height, viewHeight, tx, ty, tz, invalidate]);

  return null;
}
