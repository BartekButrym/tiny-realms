import { describe, expect, it } from 'vitest';
import { resolveAbilityCheck, resolveD20, type GameEvent } from '@tiny-realms/engine';
import { rollsFromEvents } from '../game/dice/rollDisplay';
import {
  eventSounds,
  rollRevealSounds,
  rollStartSounds,
  soundsForChange,
  type AudibleState,
} from './soundCues';
import { SILENCE } from './ambience';
import { SOUNDS } from './sounds';

const stats = { strength: 2, dexterity: 2, charisma: 1, constitution: 2 };

function attackRolls(attackerId: string, hit: boolean, enemyId = 'goblin') {
  const event: GameEvent = {
    type: 'attack',
    attack: {
      attackerId,
      targetId: attackerId === 'player' ? enemyId : 'player',
      roll: resolveD20(hit ? 15 : 3, [], 12),
      outcome: hit ? 'hit' : 'miss',
      damage: hit ? { rolls: [4], modifier: 2, total: 6 } : null,
      targetHp: { current: 3, max: 9 },
    },
  };
  return rollsFromEvents([event]);
}

describe('eventSounds', () => {
  it('sounds the loot, the quest and the start of a fight', () => {
    expect(
      eventSounds([
        { type: 'chest_opened', loot: { kind: 'coins', amount: 5 } },
        { type: 'coins_added', amount: 5 },
        { type: 'item_added', itemId: 'ranger_amulet', quantity: 1 },
        {
          type: 'quest_status_changed',
          questId: 'lost_amulet',
          from: 'active',
          to: 'ready_to_turn_in',
        },
        { type: 'combat_started', reason: 'player_attack', enemies: ['goblin'] },
      ]),
    ).toEqual(['chestOpen', 'coins', 'pickupAmulet', 'questUpdate', 'drawWeapon']);
  });

  it('celebrates the end of the quest and the fallen goblin', () => {
    expect(
      eventSounds([
        {
          type: 'quest_status_changed',
          questId: 'lost_amulet',
          from: 'ready_to_turn_in',
          to: 'completed',
        },
        { type: 'enemy_fallen', enemyId: 'goblin' },
        {
          type: 'combat_ended',
          outcome: 'victory',
          enemies: ['goblin'],
          defeated: ['goblin'],
        },
      ]),
    ).toEqual(['questComplete', 'goblinDie']);
  });

  it('announces a new level and a raised ability, but not every bit of XP', () => {
    const hp = { current: 22, max: 22 };
    expect(eventSounds([{ type: 'xp_gained', amount: 15 }])).toEqual([]);
    expect(eventSounds([{ type: 'level_up', level: 2, points: 1, hp }])).toEqual(['levelUp']);
    expect(eventSounds([{ type: 'ability_increased', ability: 'charisma', value: 2, hp }])).toEqual(
      ['abilityUp'],
    );
  });

  it('plays each sound once per batch', () => {
    expect(
      eventSounds([
        { type: 'action_rejected', action: 'open_chest', reason: 'chest_already_opened' },
        { type: 'action_rejected', action: 'open_chest', reason: 'chest_already_opened' },
      ]),
    ).toEqual(['error']);
  });
});

describe('roll sounds', () => {
  it('throws a d20, not the damage die', () => {
    const [attack, damage] = attackRolls('player', true);
    expect(attack && rollStartSounds(attack)).toEqual(['diceRoll']);
    expect(damage && rollStartSounds(damage)).toEqual([]);
  });

  it('swings and hits the goblin when the hero lands a blow', () => {
    const [attack] = attackRolls('player', true);
    expect(attack && rollRevealSounds(attack)).toEqual([
      'diceLand',
      'swordSwing',
      'hit',
      'goblinHurt',
    ]);
  });

  it('whooshes past when the goblin misses', () => {
    const [attack] = attackRolls('goblin', false);
    expect(attack && rollRevealSounds(attack)).toEqual(['diceLand', 'goblinAttack', 'miss']);
  });

  it('gives every kind of enemy its own voice', () => {
    const [bite] = attackRolls('lake_crab_1', true);
    expect(bite && rollRevealSounds(bite)).toEqual(['diceLand', 'crabAttack', 'hit']);
    const [blow] = attackRolls('player', true, 'fen_bat_2');
    expect(blow && rollRevealSounds(blow)).toEqual(['diceLand', 'swordSwing', 'hit', 'batHurt']);
    expect(eventSounds([{ type: 'enemy_fallen', enemyId: 'mine_skull_1' }])).toEqual(['skullDie']);
  });

  it('tells a passed check from a failed one', () => {
    const passed = rollsFromEvents([
      {
        type: 'ability_check',
        purpose: 'persuade_goblin',
        check: resolveAbilityCheck(15, stats, 'charisma', 12),
      },
    ]);
    const failed = rollsFromEvents([
      {
        type: 'ability_check',
        purpose: 'steal_amulet',
        check: resolveAbilityCheck(2, stats, 'dexterity', 13),
      },
    ]);
    expect(passed[0] && rollRevealSounds(passed[0])).toEqual(['diceLand', 'checkSuccess']);
    expect(failed[0] && rollRevealSounds(failed[0])).toEqual(['diceLand', 'checkFailure']);
  });
});

describe('soundsForChange', () => {
  const quiet: AudibleState = {
    pendingRolls: [],
    rollPhase: 'rolling',
    shownEvents: null,
    dialogue: null,
  };
  const rolls = attackRolls('player', true).map((roll, index) => ({ ...roll, id: index + 1 }));

  it('throws the die when a roll appears, and lands it when it settles', () => {
    const thrown = { ...quiet, pendingRolls: rolls };
    expect(soundsForChange(thrown, quiet)).toEqual(['diceRoll']);
    const settled = { ...thrown, rollPhase: 'settled' as const };
    expect(soundsForChange(settled, thrown)).toEqual([
      'diceLand',
      'swordSwing',
      'hit',
      'goblinHurt',
    ]);
    // Nothing new happened: no sound again.
    expect(soundsForChange(settled, settled)).toEqual([]);
  });

  it('sounds each batch of shown events once', () => {
    const shown = {
      ...quiet,
      shownEvents: { id: 3, events: [{ type: 'coins_added', amount: 2 }] as GameEvent[] },
    };
    expect(soundsForChange(shown, quiet)).toEqual(['coins']);
    expect(soundsForChange({ ...shown }, shown)).toEqual([]);
  });

  it('announces an opened conversation', () => {
    expect(soundsForChange({ ...quiet, dialogue: {} }, quiet)).toEqual(['dialogue']);
  });
});

describe('SOUNDS', () => {
  it('keeps every volume within 0–1 and loops only the background', () => {
    for (const [id, sound] of Object.entries(SOUNDS)) {
      expect(sound.volume, id).toBeGreaterThan(0);
      expect(sound.volume, id).toBeLessThanOrEqual(1);
      expect(sound.files.length, id).toBeGreaterThan(0);
    }
    const loops = Object.entries(SOUNDS)
      .filter(([, sound]) => 'loop' in sound)
      .map(([id]) => id);
    expect(loops.filter((id) => id !== 'forestTheme').sort()).toEqual(Object.keys(SILENCE).sort());
    expect(loops).toContain('forestTheme');
  });
});

describe("the sound of Mira's healing", () => {
  const healing = (natural: number): GameEvent => {
    const check = resolveD20(natural, [{ source: 'healing', value: 3 }], 11);
    const roll = check.success ? { rolls: [4], modifier: 3, total: 7 } : null;
    const hp = { current: 12, max: 20 };
    return { type: 'companion_healing', check, roll, hp, attemptsLeft: 2 };
  };

  it('is that of a potion, only when it works', () => {
    expect(eventSounds([healing(15)])).toEqual(['potion']);
    expect(eventSounds([healing(2)])).toEqual([]);
  });
});

describe('the blows of a fight with Mira', () => {
  const blow = (attackerId: string, targetId: string) => {
    const event: GameEvent = {
      type: 'attack',
      attack: {
        attackerId,
        targetId,
        roll: resolveD20(15, [], 12),
        outcome: 'hit',
        damage: { rolls: [4], modifier: 0, total: 4 },
        targetHp: { current: 3, max: 9 },
      },
    };
    const [roll] = rollsFromEvents([event]);
    return roll ? rollRevealSounds(roll) : [];
  };

  it('have the voices of the enemies only', () => {
    expect(blow('mira', 'goblin')).toEqual(['diceLand', 'hit', 'goblinHurt']);
    expect(blow('goblin', 'mira')).toEqual(['diceLand', 'goblinAttack', 'hit']);
  });
});
