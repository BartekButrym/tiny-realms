import { ITEMS, type ItemId } from './items';

export type InventoryEntry = { readonly id: ItemId; readonly quantity: number };

/** Items in the order they were first picked up. Each item appears at most once, quantity ≥ 1. */
export type Inventory = readonly InventoryEntry[];

export type Result<T, Reason extends string> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly reason: Reason };

export type AddItemError = 'inventory_full';
export type RemoveItemError = 'not_enough_items';

function assertQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new RangeError(`Item quantity must be a positive integer, got ${quantity}`);
  }
}

/** How many of `id` the inventory holds (0 if none). */
export function countItem(inventory: Inventory, id: ItemId): number {
  return inventory.find((entry) => entry.id === id)?.quantity ?? 0;
}

export function hasItem(inventory: Inventory, id: ItemId, quantity = 1): boolean {
  return countItem(inventory, id) >= quantity;
}

/**
 * Adds `quantity` of an item. Fails without changing anything when the result would exceed
 * the item's `maxQuantity` (e.g. a second amulet).
 */
export function addItem(
  inventory: Inventory,
  id: ItemId,
  quantity = 1,
): Result<Inventory, AddItemError> {
  assertQuantity(quantity);
  const current = countItem(inventory, id);
  if (current + quantity > ITEMS[id].maxQuantity) return { ok: false, reason: 'inventory_full' };
  if (current === 0) return { ok: true, value: [...inventory, { id, quantity }] };
  return {
    ok: true,
    value: inventory.map((entry) =>
      entry.id === id ? { id, quantity: entry.quantity + quantity } : entry,
    ),
  };
}

/** Removes `quantity` of an item; the entry disappears at 0. Fails if there are not enough. */
export function removeItem(
  inventory: Inventory,
  id: ItemId,
  quantity = 1,
): Result<Inventory, RemoveItemError> {
  assertQuantity(quantity);
  const current = countItem(inventory, id);
  if (current < quantity) return { ok: false, reason: 'not_enough_items' };
  if (current === quantity) {
    return { ok: true, value: inventory.filter((entry) => entry.id !== id) };
  }
  return {
    ok: true,
    value: inventory.map((entry) =>
      entry.id === id ? { id, quantity: entry.quantity - quantity } : entry,
    ),
  };
}
