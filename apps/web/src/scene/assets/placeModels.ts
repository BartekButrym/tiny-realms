import type { PlaceModelId } from '../../game/world/placeModels';
import { ASSETS } from '../../site';

/**
 * Buildings and props of Birchford, Mirror Lake and the bridge (Quaternius Medieval Village and
 * Ultimate Modular Ruins, FBX -> GLB; two props of Low Poly Fantasy Village), of Gloomfen
 * (Ultimate Modular Ruins, OBJ -> GLB) and of the mine (KayKit Dungeon Pack; the cart is from
 * Ultimate Modular Ruins). Their sizes at these scales are in game/world/placeModels.ts.
 * Source files and credits: docs/ASSET_CREDITS.md.
 */
export type PlaceModel = {
  readonly url: string;
  readonly scale: number;
  /** Height of the model's origin above the ground. */
  readonly y?: number;
  /** How strongly the model shines in its own colours, for flames; 0 to 1. */
  readonly glow?: number;
};

const VILLAGE = `${ASSETS}/models/village`;
const RUINS = `${ASSETS}/models/ruins`;
const MINE = `${ASSETS}/models/mine`;

export const PLACE_MODELS: Readonly<Record<PlaceModelId, PlaceModel>> = {
  inn: { url: `${VILLAGE}/inn.glb`, scale: 0.02 },
  blacksmith: { url: `${VILLAGE}/blacksmith.glb`, scale: 0.02 },
  house1: { url: `${VILLAGE}/house-1.glb`, scale: 0.02 },
  house2: { url: `${VILLAGE}/house-2.glb`, scale: 0.02 },
  stable: { url: `${VILLAGE}/stable.glb`, scale: 0.02 },
  // The pack's props are small beside its houses: they are scaled to the hero instead.
  well: { url: `${VILLAGE}/well.glb`, scale: 0.024 },
  marketStand: { url: `${VILLAGE}/market-stand.glb`, scale: 0.023 },
  fence: { url: `${VILLAGE}/fence.glb`, scale: 0.026 },
  cart: { url: `${VILLAGE}/cart.glb`, scale: 0.025 },
  hay: { url: `${VILLAGE}/hay.glb`, scale: 0.045 },
  crate: { url: `${VILLAGE}/crate.glb`, scale: 0.045 },
  barrel: { url: `${VILLAGE}/barrel.glb`, scale: 0.042 },
  bags: { url: `${VILLAGE}/bags.glb`, scale: 0.045 },
  bench: { url: `${VILLAGE}/bench.glb`, scale: 0.023 },
  lantern: { url: `${VILLAGE}/lantern.glb`, scale: 1 },
  anvil: { url: `${VILLAGE}/anvil.glb`, scale: 1 },
  // Sunk until its road lies just above the river: the hero walks on a flat plane.
  bridgeSection: { url: `${RUINS}/bridge-section.glb`, scale: 0.0125, y: -0.22 },
  ruinWall: { url: `${RUINS}/wall.glb`, scale: 0.75 },
  ruinWallBroken: { url: `${RUINS}/wall-broken.glb`, scale: 0.75 },
  ruinWallHalf: { url: `${RUINS}/wall-half.glb`, scale: 0.75 },
  columnSquare: { url: `${RUINS}/column-square.glb`, scale: 0.55 },
  candles: { url: `${RUINS}/candles.glb`, scale: 0.5, glow: 0.5 },
  timberSupport: { url: `${MINE}/timber-support.glb`, scale: 0.95 },
  rubbleLarge: { url: `${MINE}/rubble-large.glb`, scale: 1 },
  // Its handle reaches 0.4 below its origin: planted in the ground.
  mineTorch: { url: `${MINE}/torch.glb`, scale: 1.3, y: 0.48, glow: 0.9 },
  mineCrates: { url: `${MINE}/crates.glb`, scale: 0.6 },
  mineBarrels: { url: `${MINE}/barrels.glb`, scale: 0.66 },
  mineCart: { url: `${MINE}/mine-cart.glb`, scale: 0.6 },
};
