import { describe, expect, it } from 'vitest';
import {
  actionKey,
  GameMasterResponseSchema,
  GameMasterTurnRequestSchema,
  GM_LIMITS,
  type GameMasterContext,
  type GameMasterResponse,
} from './gameMaster';

const persuade = {
  type: 'attempt_approach',
  questId: 'lost_amulet',
  approachId: 'persuade_goblin',
} as const;
const fight = { action: { type: 'start_combat', encounterId: 'goblin' } } as const;
const quest = { questId: 'lost_amulet', status: 'active', approach: null, closed: [] } as const;

const context: GameMasterContext = {
  quests: [{ ...quest, closed: [] }],
  flags: [],
  hero: {
    hp: { current: 20, max: 20 },
    coins: 3,
    items: [{ itemId: 'health_potion', quantity: 1 }],
  },
  companion: 'unmet',
  disposition: 'neutral',
  availableActions: [
    { action: persuade, check: { ability: 'charisma', difficultyClass: 12 } },
    fight,
  ],
};

const request = { npcId: 'goblin', trigger: { type: 'talk' }, context };

const check = {
  questId: 'lost_amulet',
  approachId: 'persuade_goblin',
  ability: 'charisma',
  natural: 20,
  modifierTotal: 1,
  total: 21,
  difficultyClass: 12,
  outcome: 'critical_success',
};

const response: GameMasterResponse = {
  source: 'ai',
  speaker: 'goblin',
  narration: 'Mine!',
  emotion: 'hostile',
  options: [{ id: '1-end-dialogue', label: 'I am leaving.', action: { type: 'end_dialogue' } }],
  proposedCheck: null,
};

describe('actionKey', () => {
  it('names an action by its quest and approach', () => {
    expect(actionKey(persuade)).toBe('attempt_approach:lost_amulet:persuade_goblin');
    expect(actionKey({ type: 'accept_quest', questId: 'silent_mine' })).toBe(
      'accept_quest:silent_mine',
    );
    expect(actionKey(fight.action)).toBe('start_combat:goblin');
    expect(actionKey({ type: 'rest', place: 'inn' })).toBe('rest:inn');
    expect(actionKey({ type: 'end_dialogue' })).toBe('end_dialogue');
  });
});

describe('GameMasterTurnRequestSchema', () => {
  it('accepts a request and defaults the recent lines', () => {
    expect(GameMasterTurnRequestSchema.parse(request).recentLines).toEqual([]);
  });

  it('accepts a check result rolled by the engine', () => {
    const trigger = { type: 'check_result', check };
    expect(GameMasterTurnRequestSchema.safeParse({ ...request, trigger }).success).toBe(true);
  });

  const inContext = (patch: object) => ({ context: { ...context, ...patch } });

  it.each([
    [
      'too many recent lines',
      {
        recentLines: Array.from({ length: GM_LIMITS.recentLines + 1 }, () => ({
          speaker: 'player',
          text: 'hey',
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
      { trigger: { type: 'check_result', check: { ...check, natural: 21 } } },
    ],
    ['HP above maximum', inContext({ hero: { ...context.hero, hp: { current: 30, max: 20 } } })],
    ['a repeated available action', inContext({ availableActions: [fight, fight] })],
    [
      'an engine action no conversation has',
      inContext({ availableActions: [{ action: { type: 'open_chest' } }] }),
    ],
    [
      'an approach of another quest',
      inContext({ availableActions: [{ action: { ...persuade, questId: 'fen_lights' } }] }),
    ],
    [
      'a quest solved in the way of another one',
      inContext({ quests: [{ ...quest, approach: 'comfort_ghost' }] }),
    ],
    ['a quest twice', inContext({ quests: [quest, quest] })],
    ['a quest still locked', inContext({ quests: [{ ...quest, status: 'locked' }] })],
  ])('rejects %s', (_, change) => {
    expect(GameMasterTurnRequestSchema.safeParse({ ...request, ...change }).success).toBe(false);
  });
});

describe('GameMasterResponseSchema', () => {
  it('accepts an AI turn, or no turn at all', () => {
    expect(GameMasterResponseSchema.safeParse(response).success).toBe(true);
    expect(GameMasterResponseSchema.safeParse({ source: 'fallback' }).success).toBe(true);
  });

  it('requires at least one option', () => {
    expect(GameMasterResponseSchema.safeParse({ ...response, options: [] }).success).toBe(false);
  });

  it('rejects a proposed DC outside 1–30', () => {
    const { questId, approachId } = persuade;
    const proposedCheck = {
      questId,
      approachId,
      ability: 'charisma',
      difficultyClass: 0,
      reason: 'Hm.',
    };
    expect(GameMasterResponseSchema.safeParse({ ...response, proposedCheck }).success).toBe(false);
  });
});
