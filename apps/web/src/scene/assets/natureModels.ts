/**
 * Nature models (Quaternius Ultimate Stylized Nature Pack). Each file bundles several
 * variants as separate nodes; variants are selected by node name.
 * Source files and credits: docs/ASSET_CATALOG.md, docs/ASSET_CREDITS.md.
 */
import { ASSETS } from '../../site';

export type ModelSource = {
  readonly url: string;
  readonly nodes: readonly string[];
  /** Cut-out textures stored as opaque materials (e.g. grass blades) need alpha testing. */
  readonly alphaTest?: boolean;
  /**
   * Colour multipliers per material name, used to fit a pack's palette to the scene mood
   * without editing the asset (e.g. the yellow-green pine needles become deep forest green).
   */
  readonly tints?: Readonly<Record<string, string>>;
};

const BASE = `${ASSETS}/models/nature`;

export const NATURE_MODELS = {
  pines: {
    url: `${BASE}/pine-trees.glb`,
    nodes: ['PineTree_1', 'PineTree_2', 'PineTree_3', 'PineTree_4', 'PineTree_5'],
    tints: { PineTree_Leaves: '#5e9466' },
  },
  broadleaf: {
    url: `${BASE}/trees.glb`,
    nodes: ['NormalTree_1', 'NormalTree_2', 'NormalTree_3', 'NormalTree_4', 'NormalTree_5'],
    tints: { NormalTree_Leaves: '#c2d6a0' },
  },
  birches: {
    url: `${BASE}/birch-trees.glb`,
    nodes: ['BirchTree_1', 'BirchTree_2', 'BirchTree_3', 'BirchTree_4', 'BirchTree_5'],
  },
  maples: {
    url: `${BASE}/maple-trees.glb`,
    nodes: ['MapleTree_1', 'MapleTree_2', 'MapleTree_3', 'MapleTree_4', 'MapleTree_5'],
  },
  deadTreesA: {
    url: `${BASE}/dead-trees-a.glb`,
    nodes: ['DeadTree_1', 'DeadTree_2', 'DeadTree_3', 'DeadTree_4', 'DeadTree_5'],
  },
  deadTreesB: {
    url: `${BASE}/dead-trees-b.glb`,
    nodes: ['DeadTree_6', 'DeadTree_7', 'DeadTree_8', 'DeadTree_9', 'DeadTree_10'],
  },
  rocks: {
    url: `${BASE}/rocks.glb`,
    nodes: ['Rock_1', 'Rock_2', 'Rock_3', 'Rock_4', 'Rock_5'],
  },
  bushes: {
    url: `${BASE}/bushes.glb`,
    nodes: ['Bush', 'Bush_Flowers', 'Plant_1'],
    tints: { Bush_Leaves: '#b4cf98' },
  },
  grass: {
    url: `${BASE}/grass.glb`,
    nodes: ['Grass_Small', 'Grass_Large_Extruded'],
    alphaTest: true,
  },
  flowers: {
    url: `${BASE}/flowers.glb`,
    nodes: [
      'Flower_1_Clump',
      'Flower_2_Clump',
      'Flower_3_Clump',
      'Flower_4_Clump',
      'Flower_5_Clump',
    ],
  },
} as const satisfies Record<string, ModelSource>;

export const NATURE_MODEL_URLS: readonly string[] = Object.values(NATURE_MODELS).map((m) => m.url);
