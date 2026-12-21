import { describe, expect, it } from 'vitest';
import { resolveAbilityCheck, resolveD20, type GameEvent } from '@tiny-realms/engine';
import { describeEvent, describeEvents } from './describeEvent';
import { coinsLabel } from './labels';

const stats = { strength: 2, dexterity: 2, charisma: 1, constitution: 2 };

describe('describeEvent', () => {
  it('shows the whole sum of an ability check', () => {
    const check = resolveAbilityCheck(14, stats, 'charisma', 12);
    expect(describeEvent({ type: 'ability_check', purpose: 'persuade_goblin', check })).toBe(
      'Perswazja (Charyzma): k20 14 +1 = 15 przeciw ST 12 — sukces',
    );
  });

  it('names critical results', () => {
    const check = resolveAbilityCheck(1, stats, 'dexterity', 13);
    expect(describeEvent({ type: 'ability_check', purpose: 'steal_amulet', check })).toBe(
      'Kradzież (Zręczność): k20 1 +2 = 3 przeciw ST 13 — krytyczna porażka!',
    );
  });

  it('shows the attack roll, the damage and the target HP', () => {
    const event: GameEvent = {
      type: 'attack',
      attack: {
        attackerId: 'player',
        targetId: 'goblin',
        roll: resolveD20(20, [{ source: 'strength', value: 2 }], 12),
        outcome: 'critical_hit',
        damage: { rolls: [3, 5], modifier: 2, total: 10 },
        targetHp: { current: 0, max: 9 },
      },
    };
    expect(describeEvent(event)).toBe(
      'Atakujesz: k20 20 +2 = 22 przeciw KP 12 — krytyczne trafienie! Obrażenia: 2k6 3+5 +2 = 10. Goblin: 0/9 PŻ.',
    );
  });

  it('describes a goblin miss without damage', () => {
    const event: GameEvent = {
      type: 'attack',
      attack: {
        attackerId: 'goblin',
        targetId: 'player',
        roll: resolveD20(5, [{ source: 'goblin_attack', value: 3 }], 12),
        outcome: 'miss',
        damage: null,
        targetHp: { current: 20, max: 20 },
      },
    };
    expect(describeEvent(event)).toBe('Goblin atakuje: k20 5 +3 = 8 przeciw KP 12 — pudło.');
  });

  it('describes loot, coins, quest progress and refusals', () => {
    expect(
      describeEvents([
        { type: 'item_added', itemId: 'herbs', quantity: 2 },
        { type: 'coins_added', amount: 10 },
        { type: 'quest_status_changed', from: 'active', to: 'amulet_found' },
        { type: 'action_rejected', action: 'open_chest', reason: 'chest_already_opened' },
      ]),
    ).toEqual([
      'Zdobywasz: Zioła ×2.',
      'Zdobywasz 10 monet.',
      'Quest „Zaginiony amulet”: Wróć z amuletem do leśniczego.',
      'Skrzynia jest już pusta.',
    ]);
  });
});

describe('coinsLabel', () => {
  it.each([
    [0, '0 monet'],
    [1, '1 moneta'],
    [3, '3 monety'],
    [5, '5 monet'],
    [12, '12 monet'],
    [22, '22 monety'],
  ])('%i → %s', (amount, label) => {
    expect(coinsLabel(amount)).toBe(label);
  });
});
