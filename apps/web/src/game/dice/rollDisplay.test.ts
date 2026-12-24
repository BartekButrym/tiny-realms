import { describe, expect, it } from 'vitest';
import { resolveAbilityCheck, resolveD20, type GameEvent } from '@tiny-realms/engine';
import { isRollEvent, rollsFromEvents } from './rollDisplay';

const stats = { strength: 2, dexterity: 2, charisma: 1, constitution: 2 };

describe('rollsFromEvents', () => {
  it('shows an ability check with its stake, modifier, total and verdict', () => {
    const check = resolveAbilityCheck(14, stats, 'charisma', 12);
    expect(rollsFromEvents([{ type: 'ability_check', purpose: 'persuade_goblin', check }])).toEqual(
      [
        {
          title: 'Persuasion',
          stake: 'Charisma, DC 12',
          die: 'd20',
          dice: [14],
          modifiers: [{ label: 'Charisma', value: 1 }],
          total: 15,
          target: { label: 'DC', value: 12 },
          verdict: 'Success',
          tone: 'success',
        },
      ],
    );
  });

  it('marks a natural 1 as a critical failure', () => {
    const check = resolveAbilityCheck(1, stats, 'dexterity', 13);
    const [roll] = rollsFromEvents([{ type: 'ability_check', purpose: 'steal_amulet', check }]);
    expect(roll).toMatchObject({ verdict: 'Critical failure!', tone: 'critical-failure' });
  });

  it('splits a hit into the attack roll and the damage roll', () => {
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
    const [attack, damage] = rollsFromEvents([event]);
    expect(attack).toMatchObject({
      title: 'Your attack',
      dice: [20],
      total: 22,
      target: { label: 'AC', value: 12 },
      verdict: 'Critical hit!',
      tone: 'critical-success',
      strike: { attacker: 'player', target: 'goblin', hit: true },
    });
    expect(damage).toMatchObject({
      title: 'Damage',
      die: 'd6',
      dice: [3, 5],
      total: 10,
      verdict: 'Snibrik: 0/9 HP',
    });
  });

  it("shows the goblin's hit as bad news for the hero", () => {
    const event: GameEvent = {
      type: 'attack',
      attack: {
        attackerId: 'goblin',
        targetId: 'player',
        roll: resolveD20(15, [{ source: 'attack_bonus', value: 3 }], 12),
        outcome: 'hit',
        damage: { rolls: [2], modifier: 1, total: 3 },
        targetHp: { current: 17, max: 20 },
      },
    };
    const [attack, damage] = rollsFromEvents([event]);
    expect(attack).toMatchObject({
      title: "Snibrik's attack",
      modifiers: [{ label: 'attack bonus', value: 3 }],
      tone: 'failure',
      strike: { attacker: 'goblin', target: 'player', hit: true },
    });
    expect(damage).toMatchObject({ title: "Snibrik's damage", verdict: 'You: 17/20 HP' });
  });

  it('names each enemy, and moves on by itself only through the rolls of several', () => {
    const attackBy = (attackerId: string): GameEvent => ({
      type: 'attack',
      attack: {
        attackerId,
        targetId: 'player',
        roll: resolveD20(5, [{ source: 'attack_bonus', value: 2 }], 12),
        outcome: 'miss',
        damage: null,
        targetHp: { current: 20, max: 20 },
      },
    });
    const both = rollsFromEvents([attackBy('lake_crab_1'), attackBy('lake_crab_2')]);
    expect(both.map(({ title, movesOn }) => [title, movesOn])).toEqual([
      ["Klakmor's attack", true],
      ["Skorpin's attack", true],
    ]);
    expect(rollsFromEvents([attackBy('goblin')])[0]).not.toHaveProperty('movesOn');
  });

  it('shows the potion roll', () => {
    const [roll] = rollsFromEvents([
      {
        type: 'healed',
        roll: { rolls: [4], modifier: 2, total: 6 },
        hp: { current: 16, max: 20 },
      },
    ]);
    expect(roll).toMatchObject({
      title: 'Healing potion',
      dice: [4],
      total: 6,
      verdict: 'Health: 16/20',
    });
  });

  it('skips events without dice', () => {
    const events: GameEvent[] = [
      { type: 'coins_added', amount: 5 },
      { type: 'quest_status_changed', questId: 'lost_amulet', from: 'available', to: 'active' },
    ];
    expect(rollsFromEvents(events)).toEqual([]);
    expect(events.some(isRollEvent)).toBe(false);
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

  it('shows the check with its stake, then the dice of the healing', () => {
    expect(rollsFromEvents([healing(9, [4])])).toEqual([
      {
        title: "Mira's healing",
        stake: 'DC 11 · heals d6 + 3',
        die: 'd20',
        dice: [9],
        modifiers: [{ label: 'healing', value: 3 }],
        total: 12,
        target: { label: 'DC', value: 11 },
        verdict: 'Success',
        tone: 'success',
      },
      {
        title: 'Healing',
        stake: 'd6 + 3',
        die: 'd6',
        dice: [4],
        modifiers: [{ label: 'modifier', value: 3 }],
        total: 7,
        target: null,
        verdict: 'Health: 12/20',
        tone: 'success',
      },
    ]);
  });

  it('doubles the dice of a natural 20, and has none for a failure', () => {
    const [check, dice] = rollsFromEvents([healing(20, [4, 2])]);
    expect(check?.verdict).toBe('Critical success!');
    expect(dice).toMatchObject({ stake: 'critical success: 2d6 + 3', dice: [4, 2], total: 9 });
    expect(rollsFromEvents([healing(3, null)])).toHaveLength(1);
  });

  it('is left to the dice panel', () => {
    expect(isRollEvent(healing(9, [4]))).toBe(true);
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

describe('the attacks of a fight with Mira', () => {
  it('has hers as those of a friend', () => {
    const [attack, damage] = rollsFromEvents([attackOf('mira', 'lake_crab_1', true)]);
    expect(attack).toMatchObject({
      title: "Mira's attack",
      stake: 'against AC 11',
      tone: 'success',
      strike: { attacker: 'mira', target: 'lake_crab_1', hit: true },
    });
    expect(damage).toMatchObject({ title: "Mira's damage", verdict: 'Klakmor: 3/14 HP' });
  });

  it('says when an enemy goes for her', () => {
    const [attack, damage] = rollsFromEvents([attackOf('lake_crab_1', 'mira', true)]);
    expect(attack).toMatchObject({
      title: "Klakmor's attack",
      stake: 'on Mira, against AC 11',
      tone: 'failure',
    });
    expect(damage?.verdict).toBe('Mira: 3/14 HP');
  });

  it('waits for the player after her roll, but not after those of many enemies', () => {
    const rolls = rollsFromEvents([
      attackOf('mira', 'lake_crab_1', false),
      attackOf('lake_crab_1', 'mira', false),
      attackOf('lake_crab_2', 'player', false),
    ]);
    expect(rolls.map(({ movesOn }) => movesOn ?? false)).toEqual([false, true, true]);
  });
});

describe('a check Mira helps with', () => {
  it('has her bonus in a row of its own', () => {
    const extra = [{ source: 'companion', value: 2 }];
    const check = resolveAbilityCheck(9, stats, 'dexterity', 12, extra);
    const [roll] = rollsFromEvents([{ type: 'ability_check', purpose: 'lure_crabs', check }]);
    expect(roll).toMatchObject({
      modifiers: [
        { label: 'Dexterity', value: 2 },
        { label: 'Mira', value: 2 },
      ],
      total: 13,
    });
  });
});
