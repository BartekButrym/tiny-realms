import { describe, expect, it } from 'vitest';
import { CHUNK_COUNT, VIEW_SLACK, chunkOf, groupByChunk, isInView, visibleChunks } from './chunks';
import { WORLD_VEGETATION } from './worldMap';

const trees = [
  ...WORLD_VEGETATION.pines,
  ...WORLD_VEGETATION.broadleaf,
  ...WORLD_VEGETATION.deadTrees,
  ...WORLD_VEGETATION.birches,
  ...WORLD_VEGETATION.maples,
];
/** The largest tree in the pack, at the largest scale used. */
const TREE_HEIGHT = 5.2;
const TREE_RADIUS = 2.7;

describe('groupByChunk', () => {
  it('keeps every item, sorted by chunk', () => {
    const { items, starts } = groupByChunk(trees);
    expect(items).toHaveLength(trees.length);
    expect(new Set(items)).toEqual(new Set(trees));
    expect(starts).toHaveLength(CHUNK_COUNT + 1);
    for (let chunk = 0; chunk < CHUNK_COUNT; chunk += 1) {
      for (const item of items.slice(starts[chunk], starts[chunk + 1])) {
        expect(chunkOf(item)).toBe(chunk);
      }
    }
  });
});

describe('isInView', () => {
  const view = { focus: { x: 10, z: 10 }, halfWidth: 11.6, halfHeight: 6.5 };

  it('keeps what is on the screen or just outside it, and leaves out the rest', () => {
    expect(isInView(view, { x: 10, z: 10 })).toBe(true);
    // The right edge of the screen is 11.6 units along +X/-Z.
    expect(isInView(view, { x: 19, z: 1 })).toBe(true);
    expect(isInView(view, { x: 25, z: -5 })).toBe(false);
    // A tall thing below the screen still reaches into it.
    expect(isInView(view, { x: 20, z: 20 })).toBe(true);
    expect(isInView(view, { x: 30, z: 30 })).toBe(false);
  });
});

describe('visibleChunks', () => {
  const view = { halfWidth: 11.6, halfHeight: 6.5 };

  it('includes every tree that shows on the screen, wherever the camera is', () => {
    for (let x = -51; x <= 51; x += 8.5) {
      for (let z = -51; z <= 51; z += 8.5) {
        // The chunks may be a little out of date: the view has moved on since.
        const chunks = new Set(visibleChunks({ ...view, focus: { x: x + VIEW_SLACK, z } }));
        for (const tree of trees) {
          const dx = tree.x - x;
          const dz = tree.z - z;
          const screenX = (dx - dz) * Math.SQRT1_2;
          const screenY = ((-dx - dz) * Math.SQRT1_2) / Math.sqrt(3);
          const top = screenY + TREE_HEIGHT * Math.sqrt(2 / 3);
          const shows =
            Math.abs(screenX) < view.halfWidth + TREE_RADIUS &&
            screenY < view.halfHeight + TREE_RADIUS / 2 &&
            top > -view.halfHeight;
          if (shows && !chunks.has(chunkOf(tree))) expect.fail(JSON.stringify({ x, z, tree }));
        }
      }
    }
  });

  it('leaves most of the world out', () => {
    const chunks = visibleChunks({ ...view, focus: { x: 0, z: 0 } });
    expect(chunks.length).toBeLessThan(CHUNK_COUNT / 6);
    expect(chunks).toEqual([...chunks].sort((a, b) => a - b));
  });
});
