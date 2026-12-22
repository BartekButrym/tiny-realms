import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import type { Vec2 } from '@tiny-realms/engine';
import { VIEW_SLACK, visibleChunks } from '../../game/world/chunks';
import { cameraFocus } from './cameraView';

/** The chunks to draw. `version` grows whenever the list changes. */
export type ChunkView = { readonly chunks: readonly number[]; readonly version: number };

/** After the input (-1), before the meshes that draw the chunks (0). */
const VIEW_PRIORITY = -0.5;

/**
 * Works out which chunks are near the camera, once per move of the view rather than once per
 * mesh and frame. Read the result inside `useFrame`; it never triggers React renders.
 */
export function useVisibleChunks(): RefObject<ChunkView> {
  const view = useRef<ChunkView>({ chunks: [], version: 0 });
  const last = useRef<{ focus: Vec2; halfWidth: number; halfHeight: number } | null>(null);

  useFrame(({ camera, size }) => {
    const focus = cameraFocus(camera);
    const halfWidth = size.width / 2 / camera.zoom;
    const halfHeight = size.height / 2 / camera.zoom;
    const from = last.current;
    if (
      from &&
      from.halfWidth === halfWidth &&
      from.halfHeight === halfHeight &&
      // Half of the slack: the camera moves once more before this frame is drawn.
      Math.hypot(focus.x - from.focus.x, focus.z - from.focus.z) < VIEW_SLACK / 2
    ) {
      return;
    }
    last.current = { focus, halfWidth, halfHeight };
    const chunks = visibleChunks(last.current);
    const { chunks: shown, version } = view.current;
    if (chunks.length === shown.length && chunks.every((chunk, i) => chunk === shown[i])) return;
    view.current = { chunks, version: version + 1 };
  }, VIEW_PRIORITY);

  return view;
}
