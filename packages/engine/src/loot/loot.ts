import { rollInRange } from '../dice/dice';
import type { ItemId } from '../inventory/items';
import { nextRandom, type Rng } from '../rng/rng';

/** One row of a loot table: coins or an item, with a quantity range and a relative weight. */
export type LootTableEntry =
  | {
      readonly kind: 'coins';
      readonly min: number;
      readonly max: number;
      readonly weight: number;
    }
  | {
      readonly kind: 'item';
      readonly itemId: ItemId;
      readonly min: number;
      readonly max: number;
      readonly weight: number;
    };

export type LootTable = readonly LootTableEntry[];

/** What a chest gives: coins or an item, with the rolled quantity. */
export type Loot =
  | { readonly kind: 'coins'; readonly amount: number }
  | { readonly kind: 'item'; readonly itemId: ItemId; readonly quantity: number };

/** The chest near the camp (GDD 3.4): one of 2–5 coins, a health potion or a few herbs. */
export const CAMP_CHEST_LOOT: LootTable = [
  { kind: 'coins', min: 2, max: 5, weight: 1 },
  { kind: 'item', itemId: 'health_potion', min: 1, max: 1, weight: 1 },
  { kind: 'item', itemId: 'herbs', min: 1, max: 3, weight: 1 },
];

function assertTable(table: LootTable): void {
  if (table.length === 0) throw new RangeError('A loot table needs at least one entry');
  for (const entry of table) {
    if (!(entry.weight > 0) || !Number.isFinite(entry.weight)) {
      throw new RangeError(`Loot weight must be a positive number, got ${entry.weight}`);
    }
    if (!Number.isInteger(entry.min) || entry.min < 1 || entry.max < entry.min) {
      throw new RangeError(`Invalid loot quantity range [${entry.min}, ${entry.max}]`);
    }
  }
}

/**
 * Pure choice of a table row from a value in [0, 1): rows occupy consecutive slices of the
 * total weight, in table order.
 */
export function pickLootEntry(table: LootTable, roll: number): LootTableEntry {
  assertTable(table);
  if (!(roll >= 0 && roll < 1)) throw new RangeError(`Loot roll must be in [0, 1), got ${roll}`);
  const totalWeight = table.reduce((sum, entry) => sum + entry.weight, 0);
  let threshold = roll * totalWeight;
  for (const entry of table) {
    if (threshold < entry.weight) return entry;
    threshold -= entry.weight;
  }
  // Floating-point leftovers can only land past the last row.
  return table[table.length - 1] as LootTableEntry;
}

/** Rolls one entry of the table, then its quantity. Uses two RNG values. */
export function rollLoot(table: LootTable, rng: Rng): Loot {
  const entry = pickLootEntry(table, nextRandom(rng));
  const quantity = rollInRange(entry.min, entry.max, rng);
  return entry.kind === 'coins'
    ? { kind: 'coins', amount: quantity }
    : { kind: 'item', itemId: entry.itemId, quantity };
}

export type ChestState = { readonly opened: boolean };

export type OpenChestResult =
  | { readonly ok: true; readonly chest: ChestState; readonly loot: Loot }
  | { readonly ok: false; readonly reason: 'already_opened' };

/** Opens a chest once. A second attempt fails and does not consume randomness. */
export function openChest(chest: ChestState, table: LootTable, rng: Rng): OpenChestResult {
  if (chest.opened) return { ok: false, reason: 'already_opened' };
  return { ok: true, chest: { opened: true }, loot: rollLoot(table, rng) };
}
