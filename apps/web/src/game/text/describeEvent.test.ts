import { describe, expect, it } from 'vitest';
import { resolveAbilityCheck, resolveD20, type GameEvent } from '@tiny-realms/engine';
import { describeEvent, describeEvents } from './describeEvent';
import { coinsLabel } from './labels';

const stats = { strength: 2, dexterity: 2, charisma: 1, constitution: 2 };

describe('describeEvent', () => {
  it('shows the whole sum of an ability check', () => {
    const check = resolveAbilityCheck(14, stats, 'charisma', 12);
    expect(describeEvent({ type: 'ability_check', purpose: 'persuade_goblin', check })).toBe(
      'Persuasion (Charisma): d20 14 +1 = 15 against DC 12 — success',
    );
  });

  it('names critical results', () => {
    const check = resolveAbilityCheck(1, stats, 'dexterity', 13);
    expect(describeEvent({ type: 'ability_check', purpose: 'steal_amulet', check })).toBe(
      'Theft (Dexterity): d20 1 +2 = 3 against DC 13 — critical failure!',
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
      'You attack: d20 20 +2 = 22 against AC 12 — critical hit! Damage: 2d6 3+5 +2 = 10. Goblin: 0/9 HP.',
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
    expect(describeEvent(event)).toBe('The goblin attacks: d20 5 +3 = 8 against AC 12 — miss.');
  });

  it('describes loot, coins, quest progress and refusals', () => {
    expect(
      describeEvents([
        { type: 'item_added', itemId: 'herbs', quantity: 2 },
        { type: 'coins_added', amount: 10 },
        {
          type: 'quest_status_changed',
          questId: 'lost_amulet',
          from: 'active',
          to: 'ready_to_turn_in',
        },
        { type: 'action_rejected', action: 'open_chest', reason: 'chest_already_opened' },
      ]),
    ).toEqual([
      'You get: Herbs ×2.',
      'You get 10 coins.',
      `Quest "The Lost Amulet": Bring the amulet back to the ranger.`,
      'The chest is already empty.',
    ]);
  });
});

describe('levels as text', () => {
  const hp = { current: 24, max: 24 };

  it('tells of XP, new levels and raised abilities', () => {
    expect(
      describeEvents([
        { type: 'xp_gained', amount: 100 },
        { type: 'level_up', level: 2, points: 1, hp },
        { type: 'level_up', level: 4, points: 2, hp },
        { type: 'ability_increased', ability: 'strength', value: 3, hp },
        { type: 'ability_increased', ability: 'constitution', value: 3, hp },
      ]),
    ).toEqual([
      'You gain 100 XP.',
      'You reach level 2! You get 1 ability point. Health: 24/24.',
      'You reach level 4! You get 2 ability points. Health: 24/24.',
      'Strength rises to +3.',
      'Constitution rises to +3. Health: 24/24.',
    ]);
  });
});

describe('coinsLabel', () => {
  it.each([
    [0, '0 coins'],
    [1, '1 coin'],
    [3, '3 coins'],
    [22, '22 coins'],
  ])('%i → %s', (amount, label) => {
    expect(coinsLabel(amount)).toBe(label);
  });
});
