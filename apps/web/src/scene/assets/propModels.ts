import type { PropId } from '../forest/props';
import { ASSETS } from '../../site';

/**
 * Static props (Quaternius Fantasy Props MegaKit, converted glTF -> GLB, textures 512 px).
 * Source files and credits: docs/ASSET_CATALOG.md, docs/ASSET_CREDITS.md.
 */
export type PropModel = {
  readonly url: string;
  readonly scale: number;
};

/**
 * `Chest_Wood`: 1.28 x 0.69 x 0.76 units, origin at the centre of its base. The lid is a
 * separate bone animated by the clips in `CHEST_CLIPS`.
 */
export const CHEST_MODEL: PropModel = {
  url: `${ASSETS}/models/items/chest-wood.glb`,
  scale: 0.75,
};

/** Clips of `chest-wood.glb`: the lid swinging open, and the two resting poses. */
export const CHEST_CLIPS = {
  open: 'Chest_Open',
  opened: 'Chest_Opened',
  closed: 'Chest_Closed',
} as const;

const CAMP = `${ASSETS}/models/camp`;
const RUINS = `${ASSETS}/models/ruins`;

/**
 * The camp (Low Poly Fantasy Village, textures 512 px WebP) and the ruins (Ultimate Modular
 * Ruins, OBJ -> GLB, vertex colours only). Sources: docs/ASSET_CREDITS.md.
 */
export const PROP_MODEL_URLS: Readonly<Record<PropId, string>> = {
  campfire: `${CAMP}/campfire.glb`,
  bench: `${CAMP}/bench.glb`,
  stumpAxe: `${CAMP}/stump-axe.glb`,
  signpost: `${CAMP}/signpost.glb`,
  wall: `${RUINS}/wall.glb`,
  wallBroken: `${RUINS}/wall-broken.glb`,
  wallHalf: `${RUINS}/wall-half.glb`,
  wallOvergrown: `${RUINS}/wall-overgrown.glb`,
  wallArch: `${RUINS}/wall-archround-overgrown-broken.glb`,
  column: `${RUINS}/column-round.glb`,
  columnShort: `${RUINS}/column-round-short.glb`,
  floor: `${RUINS}/floor-standard.glb`,
  bricks: `${RUINS}/bricks.glb`,
  potBroken: `${RUINS}/pot1-broken.glb`,
  statueFox: `${RUINS}/statue-fox.glb`,
  skull: `${RUINS}/skull.glb`,
};

/** Dungeon & Ruins `flame_01`: a tiny looping flame (0.15 x 0.22 units), clip `burn_loop`. */
export const FLAME_MODEL = {
  url: `${ASSETS}/models/fx/flame.glb`,
  clip: 'burn_loop',
  scale: 3.2,
} as const;
