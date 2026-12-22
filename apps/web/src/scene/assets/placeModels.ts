import type { PlaceModelId } from '../../game/world/placeModels';

/**
 * Buildings and props of Birchford, Mirror Lake and the bridge (Quaternius Medieval Village and
 * Ultimate Modular Ruins, FBX -> GLB; two props of Low Poly Fantasy Village). Each file is one
 * mesh with one material. Their sizes at these scales are in game/world/placeModels.ts.
 * Source files and credits: docs/ASSET_CREDITS.md.
 */
export type PlaceModel = {
  readonly url: string;
  readonly scale: number;
  /** Height of the model's origin above the ground. */
  readonly y?: number;
};

const VILLAGE = '/assets/models/village';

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
  bridgeSection: { url: '/assets/models/ruins/bridge-section.glb', scale: 0.0125, y: -0.22 },
};
