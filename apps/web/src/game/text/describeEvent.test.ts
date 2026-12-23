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
        roll: resolveD20(5, [{ source: 'attack_bonus', value: 3 }], 12),
        outcome: 'miss',
        damage: null,
        targetHp: { current: 20, max: 20 },
      },
    };
    expect(describeEvent(event)).toBe('The goblin attacks: d20 5 +3 = 8 against AC 12 — miss.');
  });

  it('tells who attacks, falls and is left', () => {
    expect(
      describeEvents([
        {
          type: 'combat_started',
          reason: 'ambush',
          enemies: ['ridge_skull', 'ridge_bat_1', 'ridge_bat_2'],
        },
        { type: 'enemy_fallen', enemyId: 'ridge_bat_2' },
        { type: 'enemy_fallen', enemyId: 'ridge_skull' },
        { type: 'combat_ended', outcome: 'victory', enemies: ['a', 'b'], defeated: ['a', 'b'] },
        // One enemy: its fall has said it all.
        { type: 'combat_ended', outcome: 'victory', enemies: ['a'], defeated: ['a'] },
      ]),
    ).toEqual([
      'A skull and 2 bats attack you!',
      'Bat 2 falls, defeated.',
      'The skull falls, defeated.',
      'The fight is won.',
    ]);
  });

  it('tells of a rest and of waking up after a defeat', () => {
    expect(
      describeEvents([
        { type: 'coins_removed', amount: 5 },
        { type: 'rested', place: 'inn', hp: { current: 20, max: 20 } },
        { type: 'coins_removed', amount: 1 },
        { type: 'woke_up', place: 'camp', hp: { current: 10, max: 20 } },
      ]),
    ).toEqual([
      'You lose 5 coins.',
      'You rest at the inn. Health: 20/20.',
      'You lose 1 coin.',
      'You wake up by the campfire, sore but alive. Health: 10/20.',
    ]);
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

describe("Mira's healing", () => {
  const healing = (natural: number, rolls: readonly number[] | null): GameEvent => ({
    type: 'companion_healing',
    check: resolveD20(natural, [{ source: 'healing', value: 3 }], 11),
    roll: rolls && { rolls, modifier: 3, total: rolls.reduce((sum, die) => sum + die, 3) },
    hp: { current: 12, max: 20 },
    attemptsLeft: 2,
  });

  it('is told with the check, the healing and the HP after it', () => {
    expect(describeEvent(healing(9, [4]))).toBe(
      'Mira tends your wounds: d20 9 +3 = 12 against DC 11 — success. Healing: d6 4 +3 = 7 HP. Health: 12/20.',
    );
    expect(describeEvent(healing(3, null))).toBe(
      'Mira tends your wounds: d20 3 +3 = 6 against DC 11 — failure.',
    );
    expect(describeEvent(healing(1, null))).toMatch(/critical failure!$/);
  });
});

const attackOf = (attackerId: string, targetId: string, hit: boolean): GameEvent => ({
  type: 'attack',
  attack: {
    attackerId,
    targetId,
    roll: resolveD20(hit ? 15 : 3, [{ source: 'attack_bonus', value: 2 }], 11),
    outcome: hit ? 'hit' : 'miss',
    damage: hit ? { rolls: [4], modifier: 0, total: 4 } : null,
    targetHp: { current: 3, max: 14 },
  },
});

describe('a fight with Mira', () => {
  it('tells who strikes at whom', () => {
    expect(describeEvent(attackOf('mira', 'lake_crab_1', true))).toBe(
      'Mira attacks: d20 15 +2 = 17 against AC 11 — hit. Damage: d6 4 = 4. Crab 1: 3/14 HP.',
    );
    expect(describeEvent(attackOf('lake_crab_1', 'mira', false))).toBe(
      'Crab 1 attacks Mira: d20 3 +2 = 5 against AC 11 — miss.',
    );
  });

  it('tells of her guard, her fall and that she is up again', () => {
    expect(describeEvent({ type: 'companion_guarding', armorClassBonus: 2 })).toBe(
      'Mira steps in front of you: AC +2 until the end of the round.',
    );
    expect(describeEvent({ type: 'companion_fallen' })).toMatch(/Mira .*unconscious/);
    expect(describeEvent({ type: 'companion_revived', hp: { current: 4, max: 14 } })).toMatch(
      /Mira .*4\/14/,
    );
  });
});
