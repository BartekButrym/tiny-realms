import type { Camera } from 'three';
import type { Vec2 } from '@tiny-realms/engine';

/** Distance along the isometric diagonal; only affects clipping and fog, not the framing. */
export const CAMERA_DISTANCE = 40;
/** The camera hangs this far from the point it looks at, along each axis. */
export const CAMERA_OFFSET = CAMERA_DISTANCE / Math.sqrt(3);

/** The ground point in the middle of the screen. */
export function cameraFocus(camera: Camera): Vec2 {
  return { x: camera.position.x - CAMERA_OFFSET, z: camera.position.z - CAMERA_OFFSET };
}
