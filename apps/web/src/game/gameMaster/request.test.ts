import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialGameState,
  createScriptedRng,
  resolveAbilityCheck,
  type GameState,
} from '@tiny-realms/engine';
import { GM_LIMITS } from '@tiny-realms/shared';
import {
  checkResultFrom,
  gameMasterContext,
  gameMasterNpc,
  gameMasterRequest,
  recentLines,
} from './request';
import { withEnemy } from '../../test/enemies';
import { AMULET_FOUND, withAmuletQuest } from '../../test/quests';

const start = createInitialGameState();
const accepted = applyAction(
  start,
  { type: 'accept_quest', questId: 'lost_amulet' },
  createScriptedRng([]),
).state;
const withAmulet: GameState = {
  ...withAmuletQuest(accepted, AMULET_FOUND),
  player: { ...accepted.player, inventory: [{ id: 'ranger_amulet', quantity: 1 }] },
  enemies: withEnemy(accepted, 'goblin', { items: [], disposition: 'friendly' }).enemies,
};

describe('gameMasterNpc', () => {
  it('voices the ranger and the goblin, not the chest', () => {
    expect(gameMasterNpc('ranger')).toBe('ranger');
    expect(gameMasterNpc('goblin')).toBe('goblin');
    expect(gameMasterNpc('camp_chest')).toBeNull();
  });
});

describe('gameMasterContext', () => {
  it('leaves out items the contract does not know', () => {
    const inventory = [
      { id: 'herbs', quantity: 2 },
      { id: 'timber', quantity: 3 },
    ] as const;
    const state: GameState = { ...accepted, player: { ...accepted.player, inventory } };
    expect(gameMasterContext(state, 'ranger').player.inventory).toEqual([
      { itemId: 'herbs', quantity: 2 },
    ]);
  });

  it('sends a limited snapshot of the engine state', () => {
    expect(gameMasterContext(withAmulet, 'ranger')).toEqual({
      quest: { status: 'amulet_found' },
      player: {
        hp: { current: 20, max: 20 },
        stats: { strength: 2, dexterity: 2, charisma: 1, constitution: 2 },
        inventory: [{ itemId: 'ranger_amulet', quantity: 1 }],
        coins: 0,
      },
      goblin: {
        hp: { current: 9, max: 9 },
        alive: true,
        hasAmulet: false,
        disposition: 'friendly',
      },
      inCombat: false,
      availableActions: [{ action: 'return_amulet' }],
    });
  });

  it('lists only the actions of this conversation that the engine allows now', () => {
    expect(gameMasterContext(start, 'ranger').availableActions).toEqual([
      { action: 'accept_quest' },
    ]);
    expect(gameMasterContext(accepted, 'goblin').availableActions).toEqual([
      { action: 'persuade_goblin', check: { ability: 'charisma', difficultyClass: 12 } },
      { action: 'steal_amulet', check: { ability: 'dexterity', difficultyClass: 13 } },
      { action: 'start_combat' },
    ]);
    expect(gameMasterContext(withAmulet, 'goblin').availableActions).toEqual([
      { action: 'start_combat' },
    ]);
  });
});

describe('checkResultFrom', () => {
  const stats = start.player.stats;

  it('passes the rolled persuasion or theft on to the Game Master', () => {
    const check = resolveAbilityCheck(9, stats, 'dexterity', 13);
    expect(
      checkResultFrom([
        { type: 'ability_check', purpose: 'steal_amulet', check },
        {
          type: 'enemy_disposition_changed',
          enemyId: 'goblin',
          from: 'neutral',
          to: 'hostile',
        },
      ]),
    ).toEqual({
      action: 'steal_amulet',
      ability: 'dexterity',
      natural: 9,
      modifierTotal: 2,
      total: 11,
      difficultyClass: 13,
      outcome: 'failure',
    });
  });

  it('ignores escapes and events without a check', () => {
    const check = resolveAbilityCheck(15, stats, 'dexterity', 10);
    expect(checkResultFrom([{ type: 'ability_check', purpose: 'flee', check }])).toBeNull();
    expect(checkResultFrom([{ type: 'coins_added', amount: 3 }])).toBeNull();
  });
});

describe('gameMasterRequest', () => {
  it('sends only the last lines, each within the limit', () => {
    const transcript = Array.from({ length: 9 }, (_, i) => ({
      speaker: 'ranger' as const,
      text: `${i} ${'x'.repeat(700)}`,
    }));
    const lines = recentLines(transcript);
    expect(lines).toHaveLength(GM_LIMITS.recentLines);
    expect(lines[0]?.text.startsWith('3 ')).toBe(true);
    expect(lines.every((line) => line.text.length <= GM_LIMITS.lineText)).toBe(true);
  });

  it('matches the shared contract in every quest state', () => {
    for (const state of [start, accepted, withAmulet]) {
      for (const npc of ['ranger', 'goblin'] as const) {
        expect(() => gameMasterRequest(npc, state, { type: 'talk' }, [])).not.toThrow();
      }
    }
  });
});
