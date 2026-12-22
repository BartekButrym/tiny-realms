/** A point or direction on the ground plane. One unit = one logical map tile. */
export type Vec2 = { readonly x: number; readonly z: number };

/** Axis-aligned rectangle on the ground plane. */
export type Bounds = {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
};

/** A blocking map object (tree, rock) approximated by a circle on the ground plane. */
export type CircleObstacle = {
  readonly kind?: 'circle';
  readonly x: number;
  readonly z: number;
  readonly radius: number;
};

/** Everything within `radius` of the segment from `a` to `b`: a river reach, a fallen log. */
export type CapsuleObstacle = {
  readonly kind: 'capsule';
  readonly a: Vec2;
  readonly b: Vec2;
  readonly radius: number;
};

/**
 * A rectangle turned around its centre: a wall, a building. `rotation` is in radians around
 * the vertical axis with the sign of Three.js' `rotation.y`, so a model and its box share it.
 */
export type BoxObstacle = {
  readonly kind: 'box';
  readonly x: number;
  readonly z: number;
  readonly halfX: number;
  readonly halfZ: number;
  readonly rotation: number;
};

export type Obstacle = CircleObstacle | CapsuleObstacle | BoxObstacle;

/**
 * A uniform grid over the obstacles, so a step only looks at the ones nearby. Each cell lists,
 * in ascending order, every obstacle that an actor standing in that cell could touch.
 */
export type ObstacleGrid = {
  /** The list the indices in `cells` refer to. */
  readonly obstacles: readonly Obstacle[];
  readonly minX: number;
  readonly minZ: number;
  readonly cellSize: number;
  readonly columns: number;
  readonly rows: number;
  /** The largest actor the cells are valid for. */
  readonly maxActorRadius: number;
  readonly cells: readonly (readonly number[])[];
};

/** Map data that decides where actors may stand. Built from the map, not from physics. */
export type CollisionMap = {
  /** Walkable area: actors are kept fully inside it. */
  readonly bounds: Bounds;
  readonly obstacles: readonly Obstacle[];
  /**
   * Speeds up the lookups without changing any result (see `createCollisionMap`). Ignored
   * when it was built for another obstacle list.
   */
  readonly grid?: ObstacleGrid;
};

export type MovementConfig = {
  /** Walking speed in map units per second. */
  readonly speed: number;
  /** How many times faster than walking a sprint is. */
  readonly sprintFactor: number;
  /** Radius of the actor's collision circle in map units. */
  readonly radius: number;
};

/** Movement state of one actor. */
export type ActorMovement = {
  readonly position: Vec2;
  /** Heading around the vertical axis in radians; 0 faces +Z, PI / 2 faces +X. */
  readonly facing: number;
  /** True while the actor is actually travelling (not idle and not pushing against a wall). */
  readonly moving: boolean;
  /** True while the actor is travelling at sprint speed. */
  readonly sprinting: boolean;
};
