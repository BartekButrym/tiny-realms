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
 * separate bone with `Chest_Open` / `Chest_Close` clips, for opening the chest later.
 */
export const CHEST_MODEL: PropModel = {
  url: '/assets/models/items/chest-wood.glb',
  scale: 0.75,
};
