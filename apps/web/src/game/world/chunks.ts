import type { Vec2 } from '@tiny-realms/engine';
import { BACKDROP_HALF_SIZE } from './vegetation';

/**
 * The world is cut into square chunks, and only the vegetation of the chunks near the camera
 * is drawn. This is the arithmetic of it, without any rendering.
 */
export const CHUNK_SIZE = 6;
/** Jitter moves plants slightly past the edge of the backdrop. */
const HALF_SIZE = BACKDROP_HALF_SIZE + 3;
export const CHUNKS_PER_SIDE = (HALF_SIZE * 2) / CHUNK_SIZE;
export const CHUNK_COUNT = CHUNKS_PER_SIDE * CHUNKS_PER_SIDE;

const lineOf = (value: number) =>
  Math.min(CHUNKS_PER_SIDE - 1, Math.max(0, Math.floor((value + HALF_SIZE) / CHUNK_SIZE)));

export function chunkOf(p: Vec2): number {
  return lineOf(p.z) * CHUNKS_PER_SIDE + lineOf(p.x);
}

/** Items sorted by chunk: those of chunk `c` are `items[starts[c]]` to `items[starts[c + 1]]`. */
export type Chunked<T> = { readonly items: readonly T[]; readonly starts: readonly number[] };

export function groupByChunk<T extends Vec2>(items: readonly T[]): Chunked<T> {
  const chunks = Array.from({ length: CHUNK_COUNT }, (): T[] => []);
  for (const item of items) chunks[chunkOf(item)]?.push(item);
  const starts = [0];
  for (const chunk of chunks) starts.push((starts[starts.length - 1] ?? 0) + chunk.length);
  return { items: chunks.flat(), starts };
}

/** What the isometric camera shows, in world units on the screen, around `focus`. */
export type View = {
  readonly focus: Vec2;
  readonly halfWidth: number;
  readonly halfHeight: number;
};

/** Sine of the camera's angle above the ground: it looks along the diagonal of a cube. */
const CAMERA_SIN = 1 / Math.sqrt(3);

/**
 * How far outside the screen a plant can stand and still show: its crown reaches sideways, a
 * tall one below the screen reaches up into it, and its shadow falls up the screen and to the
 * left. On top of that, the view may move by `VIEW_SLACK` before the chunks are worked out again.
 */
export const VIEW_SLACK = 1;
const MARGIN_SIDE = 4 + VIEW_SLACK;
const MARGIN_TOP = 3 + VIEW_SLACK;
const MARGIN_BOTTOM = 9 + VIEW_SLACK;

/** Whether something at `p`, no larger than a tree, can show in the view with its shadow. */
export function isInView({ focus, halfWidth, halfHeight }: View, p: Vec2, reach = 0): boolean {
  const dx = p.x - focus.x;
  const dz = p.z - focus.z;
  const right = (dx - dz) * Math.SQRT1_2;
  const up = (-dx - dz) * Math.SQRT1_2;
  const halfUp = halfHeight / CAMERA_SIN;
  return (
    Math.abs(right) <= halfWidth + MARGIN_SIDE + reach &&
    up <= halfUp + MARGIN_TOP + reach &&
    up >= -halfUp - MARGIN_BOTTOM - reach
  );
}

/** Ascending numbers of the chunks whose vegetation can show in the view. */
export function visibleChunks(view: View): number[] {
  const result: number[] = [];
  // Half of a chunk's diagonal: its reach along both screen axes, which run diagonally.
  const reach = CHUNK_SIZE * Math.SQRT1_2;
  for (let row = 0; row < CHUNKS_PER_SIDE; row += 1) {
    const z = (row + 0.5) * CHUNK_SIZE - HALF_SIZE;
    for (let column = 0; column < CHUNKS_PER_SIDE; column += 1) {
      const x = (column + 0.5) * CHUNK_SIZE - HALF_SIZE;
      if (isInView(view, { x, z }, reach)) result.push(row * CHUNKS_PER_SIDE + column);
    }
  }
  return result;
}
