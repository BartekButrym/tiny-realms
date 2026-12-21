import { describe, expect, it } from 'vitest';
import { createScriptedRng, createSeededRng } from '../rng/rng';
import { CAMP_CHEST_LOOT, openChest, pickLootEntry, rollLoot, type LootTable } from './loot';

describe('pickLootEntry', () => {
  const table: LootTable = [
    { kind: 'coins', min: 1, max: 1, weight: 1 },
    { kind: 'item', itemId: 'herbs', min: 1, max: 1, weight: 3 },
  ];

  it('gives each row a slice proportional to its weight', () => {
    expect(pickLootEntry(table, 0).kind).toBe('coins');
    expect(pickLootEntry(table, 0.2499).kind).toBe('coins');
    expect(pickLootEntry(table, 0.25).kind).toBe('item');
    expect(pickLootEntry(table, 0.9999).kind).toBe('item');
  });

  it('rejects empty tables and bad weights', () => {
    expect(() => pickLootEntry([], 0.5)).toThrow(RangeError);
    expect(() => pickLootEntry([{ kind: 'coins', min: 1, max: 2, weight: 0 }], 0.5)).toThrow();
  });
});

describe('camp chest loot', () => {
  it('rolls the row, then the quantity', () => {
    // Row 1/3 (coins), then the top of 2–5.
    expect(rollLoot(CAMP_CHEST_LOOT, createScriptedRng([0.1, 0.99]))).toEqual({
      kind: 'coins',
      amount: 5,
    });
    expect(rollLoot(CAMP_CHEST_LOOT, createScriptedRng([0.5, 0]))).toEqual({
      kind: 'item',
      itemId: 'health_potion',
      quantity: 1,
    });
    expect(rollLoot(CAMP_CHEST_LOOT, createScriptedRng([0.9, 0.5]))).toEqual({
      kind: 'item',
      itemId: 'herbs',
      quantity: 2,
    });
  });

  it('only ever gives 2–5 coins, one potion or 1–3 herbs', () => {
    const rng = createSeededRng(2026);
    const seen = new Set<string>();
    for (let i = 0; i < 3_000; i += 1) {
      const loot = rollLoot(CAMP_CHEST_LOOT, rng);
      seen.add(loot.kind === 'coins' ? `coins:${loot.amount}` : `${loot.itemId}:${loot.quantity}`);
    }
    expect([...seen].sort()).toEqual([
      'coins:2',
      'coins:3',
      'coins:4',
      'coins:5',
      'health_potion:1',
      'herbs:1',
      'herbs:2',
      'herbs:3',
    ]);
  });
});

describe('openChest', () => {
  it('opens a closed chest and gives loot', () => {
    const result = openChest({ opened: false }, CAMP_CHEST_LOOT, createScriptedRng([0.5, 0]));
    expect(result).toEqual({
      ok: true,
      chest: { opened: true },
      loot: { kind: 'item', itemId: 'health_potion', quantity: 1 },
    });
  });

  it('can be opened only once and then uses no randomness', () => {
    expect(openChest({ opened: true }, CAMP_CHEST_LOOT, createScriptedRng([]))).toEqual({
      ok: false,
      reason: 'already_opened',
    });
  });
});
