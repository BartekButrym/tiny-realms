import type { BoxObstacle, Vec2 } from '@tiny-realms/engine';

/**
 * The buildings and props of the places added by the expansion, and the space each takes up.
 * All sizes are in map units, in the model's own axes, at the scale of the renderer
 * (scene/assets/placeModels.ts); they were measured from the triangles of the GLB files.
 */
export type PlaceModelId =
  | 'inn'
  | 'blacksmith'
  | 'house1'
  | 'house2'
  | 'stable'
  | 'well'
  | 'marketStand'
  | 'fence'
  | 'cart'
  | 'hay'
  | 'crate'
  | 'barrel'
  | 'bags'
  | 'bench'
  | 'lantern'
  | 'anvil'
  | 'bridgeSection'
  | 'ruinWall'
  | 'ruinWallBroken'
  | 'ruinWallHalf'
  | 'columnSquare'
  | 'candles'
  | 'timberSupport'
  | 'rubbleLarge'
  | 'mineTorch'
  | 'mineCrates'
  | 'mineBarrels'
  | 'mineCart';

/** A rectangle in the model's own axes. */
type LocalBox = Vec2 & { readonly halfX: number; readonly halfZ: number };

/** One storey of a model, from `minY` to `maxY` above the ground. */
export type Storey = {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly minY: number;
  readonly maxY: number;
};

export type PlaceModelShape = {
  /** What blocks the hero. */
  readonly footprint: readonly LocalBox[];
  /**
   * The whole model as stacked boxes, roof included: what can stand between the hero and the
   * camera. Only for models tall enough to hide the hero.
   */
  readonly storeys?: readonly Storey[];
  /** Where somebody stands who is about to knock. */
  readonly door?: Vec2;
};

const box = (x: number, z: number, halfX: number, halfZ: number): LocalBox => ({
  x,
  z,
  halfX,
  halfZ,
});
const storey = (
  [minY, maxY]: readonly [number, number],
  [minX, maxX]: readonly [number, number],
  [minZ, maxZ]: readonly [number, number],
): Storey => ({ minX, maxX, minZ, maxZ, minY, maxY });

export const PLACE_MODEL_SHAPES: Readonly<Record<PlaceModelId, PlaceModelShape>> = {
  // The rails of the front porch leave a gap in front of the door; the back one is shut.
  inn: {
    footprint: [
      box(0, 0, 2.9, 2.75),
      box(-1.9, 3.3, 0.95, 0.6),
      box(1.85, 3.3, 0.98, 0.6),
      box(0, -3.3, 2.85, 0.6),
    ],
    storeys: [
      storey([0, 2], [-2.8, 2.7], [-3.9, 3.9]),
      storey([2, 3], [-3.85, 3.7], [-4.05, 4.05]),
      storey([3, 5.5], [-3.85, 3.7], [-3, 3]),
      storey([5.5, 7], [-4.05, 4.05], [-0.9, 0.9]),
    ],
    door: { x: -0.1, z: 3.3 },
  },
  // The house, the chimney and the open workshop beside it.
  blacksmith: {
    footprint: [box(-0.1, 0, 2.4, 2.5), box(-2.75, 1.3, 0.55, 1.3), box(-3.8, 0, 1.35, 1.6)],
    storeys: [
      storey([0, 1.5], [-5.15, 2.15], [-2.3, 2.65]),
      storey([1.5, 4.5], [-4.7, 2.65], [-3.1, 3.1]),
      storey([4.5, 6], [-1, 1], [-3.35, 3.25]),
    ],
    door: { x: -0.1, z: 3.2 },
  },
  house1: {
    footprint: [box(0, 0.05, 1.65, 1.75)],
    storeys: [
      storey([0, 1.5], [-1.75, 1.75], [-1.7, 1.8]),
      storey([1.5, 3.5], [-1.95, 1.95], [-2.12, 2.12]),
      storey([3.5, 4.5], [-2.15, 2.15], [-2.5, 2.5]),
      storey([4.5, 6], [-1.4, 1.4], [-2.5, 2.5]),
      storey([6, 6.8], [-0.85, 0.3], [-2.7, 2.65]),
    ],
    door: { x: 0.1, z: 2.5 },
  },
  // The upper floor hangs over the door and rests on two posts.
  house2: {
    footprint: [
      box(-0.05, 0, 1.8, 1.8),
      box(-2, -0.85, 0.3, 0.6),
      box(-1.75, -3.62, 0.15, 0.15),
      box(1.75, -3.62, 0.15, 0.15),
    ],
    storeys: [
      storey([0, 1.5], [-2.25, 1.85], [-1.75, 1.75]),
      storey([1.5, 3.5], [-2.25, 2], [-3.6, 2.2]),
      storey([3.5, 4.5], [-2.25, 2.2], [-3.95, 2.6]),
      storey([4.5, 6.5], [-2.2, 1.45], [-4.15, 2.7]),
    ],
    door: { x: -0.1, z: -2.6 },
  },
  // The house, and the wing with the fenced stalls and the door at its end.
  stable: {
    footprint: [box(-0.05, 0.65, 2.1, 2.75), box(-4.75, 0.2, 2.6, 2.3)],
    storeys: [
      storey([0, 1.5], [-7.1, 1.65], [-1.9, 3.55]),
      storey([1.5, 4], [-7.2, 2.1], [-2.5, 3.9]),
      storey([4, 4.95], [-0.3, 0.9], [-2.6, 4.1]),
    ],
    door: { x: -8, z: -0.45 },
  },
  well: {
    footprint: [box(0, 0.25, 0.8, 1.15)],
    storeys: [
      storey([0, 1], [-0.8, 0.8], [-0.8, 1]),
      storey([1, 1.8], [-0.78, 0.75], [-0.9, 1.15]),
      storey([1.8, 2.4], [-0.43, 0.41], [-0.9, 1.15]),
    ],
  },
  marketStand: {
    footprint: [box(0, 0, 0.8, 1.35)],
    storeys: [storey([0, 2.4], [-1.1, 1.1], [-1.37, 1.37])],
  },
  fence: { footprint: [box(0, 0, 1.04, 0.1)] },
  cart: {
    footprint: [box(0, 0.35, 0.55, 1.15)],
    storeys: [storey([0, 2], [-0.58, 0.58], [-0.8, 1.5])],
  },
  hay: { footprint: [box(0, 0, 0.27, 0.27)] },
  crate: { footprint: [box(0, 0, 0.36, 0.36)] },
  barrel: { footprint: [box(0, 0, 0.34, 0.34)] },
  bags: { footprint: [box(0, 0, 0.5, 0.45)] },
  bench: { footprint: [box(0, 0.1, 0.76, 0.28)] },
  lantern: { footprint: [box(0, 0, 0.17, 0.34)] },
  anvil: { footprint: [box(0, 0, 0.4, 0.32)] },
  // Flat: what blocks at the bridge is the river (water.ts).
  bridgeSection: { footprint: [] },
  // Shoulder-high at this scale. They stand up the screen from where the hero can be.
  ruinWall: { footprint: [box(0, -0.08, 0.75, 0.12)] },
  ruinWallBroken: { footprint: [box(0, -0.08, 0.75, 0.12)] },
  ruinWallHalf: { footprint: [box(0, 0.08, 0.38, 0.12)] },
  columnSquare: { footprint: [box(0, 0, 0.2, 0.2)] },
  candles: { footprint: [box(0.03, -0.02, 0.22, 0.22)] },
  // Two posts and a beam; the hero walks through between the posts.
  timberSupport: {
    footprint: [box(-1.78, 0, 0.12, 0.47), box(1.78, 0, 0.12, 0.47)],
    storeys: [
      storey([0, 3.1], [-1.9, -1.6], [-0.3, 0.3]),
      storey([0, 3.1], [1.6, 1.9], [-0.3, 0.3]),
      storey([2.7, 3.8], [-1.9, 1.9], [-0.48, 0.48]),
    ],
  },
  // A slope: its lowest stones lie in front of what blocks.
  rubbleLarge: { footprint: [box(0, -0.1, 3.5, 1.1)] },
  mineTorch: { footprint: [box(0, 0, 0.12, 0.12)] },
  mineCrates: { footprint: [box(-0.03, -0.02, 0.6, 0.63)] },
  mineBarrels: { footprint: [box(0, 0, 0.6, 0.33)] },
  mineCart: { footprint: [box(0.06, -0.1, 0.72, 0.62)] },
};

export type PlacePlacement = {
  readonly model: PlaceModelId;
  readonly x: number;
  readonly z: number;
  /** Rotation around the vertical axis, radians, as Three.js' `rotation.y`. */
  readonly rotation: number;
};

/** A point given in the axes of a placed model, on the map. */
export function toMap(placement: PlacePlacement, local: Vec2): Vec2 {
  const cos = Math.cos(placement.rotation);
  const sin = Math.sin(placement.rotation);
  return {
    x: placement.x + local.x * cos + local.z * sin,
    z: placement.z - local.x * sin + local.z * cos,
  };
}

/** The other way round: a direction (or an offset) on the map in the axes of a placed model. */
export function toModelAxes(placement: PlacePlacement, offset: Vec2): Vec2 {
  const cos = Math.cos(placement.rotation);
  const sin = Math.sin(placement.rotation);
  return { x: offset.x * cos - offset.z * sin, z: offset.x * sin + offset.z * cos };
}

/** The blocking boxes of placed models, in map units. */
export function placementObstacles(placements: readonly PlacePlacement[]): BoxObstacle[] {
  return placements.flatMap((placement) =>
    PLACE_MODEL_SHAPES[placement.model].footprint.map((local) => ({
      kind: 'box' as const,
      ...toMap(placement, local),
      halfX: local.halfX,
      halfZ: local.halfZ,
      rotation: placement.rotation,
    })),
  );
}

export type Door = { readonly model: PlaceModelId; readonly position: Vec2 };

/** Where to stand in front of the door of each building. */
export function doorsOf(placements: readonly PlacePlacement[]): Door[] {
  return placements.flatMap((placement) => {
    const { door } = PLACE_MODEL_SHAPES[placement.model];
    return door ? [{ model: placement.model, position: toMap(placement, door) }] : [];
  });
}
