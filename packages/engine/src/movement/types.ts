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
  readonly x: number;
  readonly z: number;
  readonly radius: number;
};

/** Map data that decides where actors may stand. Built from the map, not from physics. */
export type CollisionMap = {
  /** Walkable area: actors are kept fully inside it. */
  readonly bounds: Bounds;
  readonly obstacles: readonly CircleObstacle[];
};

export type MovementConfig = {
  /** Movement speed in map units per second. */
  readonly speed: number;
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
};
