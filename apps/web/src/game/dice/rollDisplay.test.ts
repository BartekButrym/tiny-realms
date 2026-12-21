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
          title: 'Perswazja',
          stake: 'Charyzma, ST 12',
          die: 'd20',
          dice: [14],
          modifiers: [{ label: 'Charyzma', value: 1 }],
          total: 15,
          target: { label: 'ST', value: 12 },
          verdict: 'Sukces',
          tone: 'success',
        },
      ],
    );
  });

  it('marks a natural 1 as a critical failure', () => {
    const check = resolveAbilityCheck(1, stats, 'dexterity', 13);
    const [roll] = rollsFromEvents([{ type: 'ability_check', purpose: 'steal_amulet', check }]);
    expect(roll).toMatchObject({ verdict: 'Krytyczna porażka!', tone: 'critical-failure' });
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
      title: 'Twój atak',
      dice: [20],
      total: 22,
      target: { label: 'KP', value: 12 },
      verdict: 'Krytyczne trafienie!',
      tone: 'critical-success',
      strike: { attacker: 'player', hit: true },
    });
    expect(damage).toMatchObject({
      title: 'Obrażenia',
      die: 'd6',
      dice: [3, 5],
      total: 10,
      verdict: 'Goblin: 0/9 PŻ',
    });
  });

  it("shows the goblin's hit as bad news for the hero", () => {
    const event: GameEvent = {
      type: 'attack',
      attack: {
        attackerId: 'goblin',
        targetId: 'player',
        roll: resolveD20(15, [{ source: 'goblin_attack', value: 3 }], 12),
        outcome: 'hit',
        damage: { rolls: [2], modifier: 1, total: 3 },
        targetHp: { current: 17, max: 20 },
      },
    };
    const [attack, damage] = rollsFromEvents([event]);
    expect(attack).toMatchObject({
      title: 'Atak goblina',
      modifiers: [{ label: 'premia goblina', value: 3 }],
      tone: 'failure',
      strike: { attacker: 'goblin', hit: true },
    });
    expect(damage).toMatchObject({ title: 'Obrażenia od goblina', verdict: 'Ty: 17/20 PŻ' });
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
      title: 'Mikstura lecząca',
      dice: [4],
      total: 6,
      verdict: 'Zdrowie: 16/20',
    });
  });

  it('skips events without dice', () => {
    const events: GameEvent[] = [
      { type: 'coins_added', amount: 5 },
      { type: 'quest_status_changed', from: 'not_started', to: 'active' },
    ];
    expect(rollsFromEvents(events)).toEqual([]);
    expect(events.some(isRollEvent)).toBe(false);
  });
});
