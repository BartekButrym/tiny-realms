import type { Camera } from 'three';
import type { View } from '../../game/world/chunks';
import type { Vec2 } from '@tiny-realms/engine';

/** Distance along the isometric diagonal; only affects clipping and fog, not the framing. */
export const CAMERA_DISTANCE = 40;
/** The camera hangs this far from the point it looks at, along each axis. */
export const CAMERA_OFFSET = CAMERA_DISTANCE / Math.sqrt(3);

/** The ground point in the middle of the screen. */
export function cameraFocus(camera: Camera): Vec2 {
  return { x: camera.position.x - CAMERA_OFFSET, z: camera.position.z - CAMERA_OFFSET };
}

/** What the camera shows now; `size` is that of the canvas in pixels. */
export function cameraView(
  camera: Camera & { readonly zoom: number },
  size: { readonly width: number; readonly height: number },
): View {
  return {
    focus: cameraFocus(camera),
    halfWidth: size.width / 2 / camera.zoom,
    halfHeight: size.height / 2 / camera.zoom,
  };
}
