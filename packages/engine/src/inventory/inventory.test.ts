import { describe, expect, it } from 'vitest';
import { addItem, countItem, hasItem, removeItem, type Inventory } from './inventory';

function unwrap<T>(result: { ok: true; value: T } | { ok: false; reason: string }): T {
  if (!result.ok) throw new Error(result.reason);
  return result.value;
}

describe('inventory', () => {
  it('adds new items in pickup order', () => {
    const bag = unwrap(addItem(unwrap(addItem([], 'herbs', 2)), 'health_potion'));
    expect(bag).toEqual([
      { id: 'herbs', quantity: 2 },
      { id: 'health_potion', quantity: 1 },
    ]);
  });

  it('stacks an item already in the bag', () => {
    const bag = unwrap(addItem([{ id: 'herbs', quantity: 2 }], 'herbs', 3));
    expect(bag).toEqual([{ id: 'herbs', quantity: 5 }]);
    expect(countItem(bag, 'herbs')).toBe(5);
    expect(hasItem(bag, 'herbs', 5)).toBe(true);
    expect(hasItem(bag, 'herbs', 6)).toBe(false);
  });

  it('holds at most one amulet', () => {
    const bag = unwrap(addItem([], 'ranger_amulet'));
    expect(addItem(bag, 'ranger_amulet')).toEqual({ ok: false, reason: 'inventory_full' });
  });

  it('removes part of a stack, or the whole entry', () => {
    const bag: Inventory = [
      { id: 'herbs', quantity: 3 },
      { id: 'health_potion', quantity: 1 },
    ];
    expect(unwrap(removeItem(bag, 'herbs', 2))).toEqual([
      { id: 'herbs', quantity: 1 },
      { id: 'health_potion', quantity: 1 },
    ]);
    expect(unwrap(removeItem(bag, 'health_potion'))).toEqual([{ id: 'herbs', quantity: 3 }]);
  });

  it('refuses to remove items the player does not have', () => {
    expect(removeItem([], 'ranger_amulet')).toEqual({ ok: false, reason: 'not_enough_items' });
    expect(removeItem([{ id: 'herbs', quantity: 1 }], 'herbs', 2).ok).toBe(false);
  });

  it('rejects non-positive quantities', () => {
    expect(() => addItem([], 'herbs', 0)).toThrow(RangeError);
    expect(() => removeItem([], 'herbs', -1)).toThrow(RangeError);
  });

  it('never mutates the original inventory', () => {
    const bag: Inventory = Object.freeze([Object.freeze({ id: 'herbs' as const, quantity: 1 })]);
    unwrap(addItem(bag, 'herbs'));
    unwrap(removeItem(bag, 'herbs'));
    expect(bag).toEqual([{ id: 'herbs', quantity: 1 }]);
  });
});
