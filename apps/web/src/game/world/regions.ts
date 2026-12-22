import type { Bounds, Vec2 } from '@tiny-realms/engine';

/** The world and its regions (docs/EXPANSION.md, section 3). One unit = one logical tile. */
export const WORLD_HALF_SIZE = 54;

export const WORLD_BOUNDS: Bounds = {
  minX: -WORLD_HALF_SIZE,
  maxX: WORLD_HALF_SIZE,
  minZ: -WORLD_HALF_SIZE,
  maxZ: WORLD_HALF_SIZE,
};

export const REGION_IDS = [
  'forgotten_forest',
  'birchford',
  'mirror_lake',
  'gloomfen',
  'greyridge',
] as const;
export type RegionId = (typeof REGION_IDS)[number];

export type Region = { readonly id: RegionId; readonly center: Vec2; readonly radius: number };

export const REGIONS: readonly Region[] = [
  { id: 'forgotten_forest', center: { x: 0, z: 0 }, radius: 14 },
  { id: 'birchford', center: { x: 32, z: 26 }, radius: 13 },
  { id: 'mirror_lake', center: { x: 34, z: -28 }, radius: 12 },
  { id: 'gloomfen', center: { x: -32, z: 30 }, radius: 15 },
  { id: 'greyridge', center: { x: -34, z: -40 }, radius: 13 },
];

const BY_ID = new Map(REGIONS.map((region) => [region.id, region]));

export function getRegion(id: RegionId): Region {
  const region = BY_ID.get(id);
  if (!region) throw new Error(`Unknown region "${id}"`);
  return region;
}

/** The region that `p` is in, or null in the woods between the regions. */
export function regionAt(p: Vec2): RegionId | null {
  const region = REGIONS.find(
    ({ center, radius }) => Math.hypot(p.x - center.x, p.z - center.z) <= radius,
  );
  return region?.id ?? null;
}
