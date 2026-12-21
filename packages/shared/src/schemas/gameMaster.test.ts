import { describe, expect, it } from 'vitest';
import {
  GameMasterResponseSchema,
  GameMasterTurnRequestSchema,
  GM_LIMITS,
  type GameMasterContext,
  type GameMasterResponse,
} from './gameMaster';

const context: GameMasterContext = {
  quest: { status: 'active' },
  player: {
    hp: { current: 20, max: 20 },
    stats: { strength: 2, dexterity: 2, charisma: 1, constitution: 2 },
    inventory: [{ itemId: 'health_potion', quantity: 1 }],
    coins: 3,
  },
  goblin: { hp: { current: 9, max: 9 }, alive: true, hasAmulet: true, disposition: 'neutral' },
  inCombat: false,
  availableActions: [
    { action: 'persuade_goblin', check: { ability: 'charisma', difficultyClass: 12 } },
    { action: 'start_combat' },
  ],
};

const request = { npcId: 'goblin', trigger: { type: 'talk' }, context };

const response: GameMasterResponse = {
  source: 'ai',
  speaker: 'goblin',
  narration: 'Moje!',
  emotion: 'hostile',
  options: [{ id: '1-end-dialogue', label: 'I am leaving.', action: 'end_dialogue' }],
  proposedCheck: null,
};

describe('GameMasterTurnRequestSchema', () => {
  it('accepts a request and defaults the recent lines', () => {
    expect(GameMasterTurnRequestSchema.parse(request).recentLines).toEqual([]);
  });

  it('accepts a check result rolled by the engine', () => {
    const result = GameMasterTurnRequestSchema.safeParse({
      ...request,
      trigger: {
        type: 'check_result',
        check: {
          action: 'persuade_goblin',
          ability: 'charisma',
          natural: 20,
          modifierTotal: 1,
          total: 21,
          difficultyClass: 12,
          outcome: 'critical_success',
        },
      },
    });

    expect(result.success).toBe(true);
  });

  it.each([
    [
      'too many recent lines',
      {
        recentLines: Array.from({ length: GM_LIMITS.recentLines + 1 }, () => ({
          speaker: 'player',
          text: 'hej',
        })),
      },
    ],
    [
      'a too long player message',
      { trigger: { type: 'talk', playerMessage: 'a'.repeat(GM_LIMITS.playerMessage + 1) } },
    ],
    ['an unknown trigger', { trigger: { type: 'cheat' } }],
    [
      'a natural roll above 20',
      {
        trigger: {
          type: 'check_result',
          check: {
            action: 'steal_amulet',
            ability: 'dexterity',
            natural: 21,
            modifierTotal: 2,
            total: 23,
            difficultyClass: 13,
            outcome: 'success',
          },
        },
      },
    ],
    [
      'HP above maximum',
      { context: { ...context, player: { ...context.player, hp: { current: 30, max: 20 } } } },
    ],
    [
      'a repeated available action',
      {
        context: {
          ...context,
          availableActions: [{ action: 'start_combat' }, { action: 'start_combat' }],
        },
      },
    ],
    [
      'an available action outside the allowlist',
      { context: { ...context, availableActions: [{ action: 'open_chest' }] } },
    ],
  ])('rejects %s', (_, change) => {
    expect(GameMasterTurnRequestSchema.safeParse({ ...request, ...change }).success).toBe(false);
  });
});

describe('GameMasterResponseSchema', () => {
  it('accepts a response', () => {
    expect(GameMasterResponseSchema.safeParse(response).success).toBe(true);
  });

  it('requires at least one option', () => {
    expect(GameMasterResponseSchema.safeParse({ ...response, options: [] }).success).toBe(false);
  });

  it('rejects a proposed DC outside 1–30', () => {
    const proposedCheck = {
      action: 'persuade_goblin',
      ability: 'charisma',
      difficultyClass: 0,
      reason: 'Hm.',
    };
    expect(GameMasterResponseSchema.safeParse({ ...response, proposedCheck }).success).toBe(false);
  });
});
