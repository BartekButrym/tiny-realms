import { obstacleBounds } from './obstacles';
import type { Bounds, CollisionMap, Obstacle, ObstacleGrid } from './types';

const CELL_SIZE = 4;
/** Actors up to this radius can use the grid; every character is well below it. */
const MAX_ACTOR_RADIUS = 0.75;
/** A step may end just outside the bounds before it is clamped back, so the grid goes further. */
const OUTER_MARGIN = 1;

function createObstacleGrid(bounds: Bounds, obstacles: readonly Obstacle[]): ObstacleGrid {
  const minX = bounds.minX - OUTER_MARGIN;
  const minZ = bounds.minZ - OUTER_MARGIN;
  const columns = Math.ceil((bounds.maxX + OUTER_MARGIN - minX) / CELL_SIZE);
  const rows = Math.ceil((bounds.maxZ + OUTER_MARGIN - minZ) / CELL_SIZE);
  const cells = Array.from({ length: columns * rows }, (): number[] => []);
  const clampTo = (value: number, count: number) => Math.min(count - 1, Math.max(0, value));

  obstacles.forEach((obstacle, index) => {
    const box = obstacleBounds(obstacle);
    const firstColumn = Math.floor((box.minX - MAX_ACTOR_RADIUS - minX) / CELL_SIZE);
    const lastColumn = Math.floor((box.maxX + MAX_ACTOR_RADIUS - minX) / CELL_SIZE);
    const firstRow = Math.floor((box.minZ - MAX_ACTOR_RADIUS - minZ) / CELL_SIZE);
    const lastRow = Math.floor((box.maxZ + MAX_ACTOR_RADIUS - minZ) / CELL_SIZE);
    if (lastColumn < 0 || firstColumn >= columns || lastRow < 0 || firstRow >= rows) return;
    for (let row = clampTo(firstRow, rows); row <= clampTo(lastRow, rows); row += 1) {
      for (
        let column = clampTo(firstColumn, columns);
        column <= clampTo(lastColumn, columns);
        column += 1
      ) {
        cells[row * columns + column]?.push(index);
      }
    }
  });

  return {
    obstacles,
    minX,
    minZ,
    cellSize: CELL_SIZE,
    columns,
    rows,
    maxActorRadius: MAX_ACTOR_RADIUS,
    cells,
  };
}

/** A collision map with a grid over its obstacles: use it for every map with many of them. */
export function createCollisionMap(bounds: Bounds, obstacles: readonly Obstacle[]): CollisionMap {
  return { bounds, obstacles, grid: createObstacleGrid(bounds, obstacles) };
}

/**
 * Ascending indices of the obstacles that a circle of `radius` centred on (x, z) can touch, or
 * null when the grid cannot tell and every obstacle has to be checked.
 */
export function nearbyObstacles(
  map: CollisionMap,
  x: number,
  z: number,
  radius: number,
): readonly number[] | null {
  const { grid } = map;
  if (!grid || grid.obstacles !== map.obstacles || radius > grid.maxActorRadius) return null;
  const column = Math.floor((x - grid.minX) / grid.cellSize);
  const row = Math.floor((z - grid.minZ) / grid.cellSize);
  if (column < 0 || column >= grid.columns || row < 0 || row >= grid.rows) return null;
  return grid.cells[row * grid.columns + column] ?? null;
}
