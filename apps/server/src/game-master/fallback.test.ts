import {
  GameMasterResponseSchema,
  type CheckResult,
  type GameMasterContext,
  type GameMasterResponse,
} from '@tiny-realms/shared';
import { describe, expect, it } from 'vitest';
import { fallbackTurn } from './fallback';
import { GOBLIN_ACTIONS, startContext, turnRequest } from './testFixtures';

function actions(response: GameMasterResponse): string[] {
  return response.options.map((option) => option.action);
}

function ranger(context: Partial<GameMasterContext>): GameMasterResponse {
  return fallbackTurn(turnRequest({ npcId: 'ranger', context: startContext(context) }));
}

const checkResult = (overrides: Partial<CheckResult>): CheckResult => ({
  action: 'persuade_goblin',
  ability: 'charisma',
  natural: 15,
  modifierTotal: 1,
  total: 16,
  difficultyClass: 12,
  outcome: 'success',
  ...overrides,
});

describe('fallbackTurn', () => {
  it('lets the ranger give the quest before it starts', () => {
    const response = ranger({ availableActions: [{ action: 'accept_quest' }] });

    expect(response.source).toBe('fallback');
    expect(response.speaker).toBe('ranger');
    expect(actions(response)).toEqual(['accept_quest', 'end_dialogue']);
  });

  it('lets the ranger take the amulet back once it is found', () => {
    const response = ranger({
      quest: { status: 'amulet_found' },
      availableActions: [{ action: 'return_amulet' }],
    });

    expect(actions(response)).toEqual(['return_amulet', 'end_dialogue']);
  });

  it('offers the goblin paths the engine allows', () => {
    const response = fallbackTurn(turnRequest());

    expect(actions(response)).toEqual([
      'persuade_goblin',
      'steal_amulet',
      'start_combat',
      'end_dialogue',
    ]);
  });

  it('never offers an action the engine does not allow', () => {
    const hostile = startContext({
      goblin: { hp: { current: 9, max: 9 }, alive: true, hasAmulet: true, disposition: 'hostile' },
      availableActions: GOBLIN_ACTIONS.filter((entry) => entry.action !== 'persuade_goblin'),
    });

    const response = fallbackTurn(turnRequest({ context: hostile }));

    expect(actions(response)).toEqual(['steal_amulet', 'start_combat', 'end_dialogue']);
  });

  it('narrates a check result without offering new actions', () => {
    const response = fallbackTurn(
      turnRequest({ trigger: { type: 'check_result', check: checkResult({}) } }),
    );

    expect(response.speaker).toBe('goblin');
    expect(response.emotion).toBe('friendly');
    expect(actions(response)).toEqual(['end_dialogue']);
  });

  it('describes a failed theft as the start of a fight', () => {
    const response = fallbackTurn(
      turnRequest({
        trigger: {
          type: 'check_result',
          check: checkResult({ action: 'steal_amulet', ability: 'dexterity', outcome: 'failure' }),
        },
        context: startContext({ inCombat: true }),
      }),
    );

    expect(response.emotion).toBe('hostile');
    expect(response.narration).toMatch(/lunges at you/);
  });

  it.each<[string, Partial<GameMasterContext>]>([
    ['not started', { quest: { status: 'not_started' } }],
    ['active', { quest: { status: 'active' } }],
    ['amulet found', { quest: { status: 'amulet_found' } }],
    ['completed', { quest: { status: 'completed' } }],
  ])('returns a valid response for the ranger when the quest is %s', (_, context) => {
    expect(GameMasterResponseSchema.safeParse(ranger(context)).success).toBe(true);
  });

  it.each<[string, GameMasterContext['goblin']]>([
    [
      'neutral',
      { hp: { current: 9, max: 9 }, alive: true, hasAmulet: true, disposition: 'neutral' },
    ],
    [
      'hostile',
      { hp: { current: 5, max: 9 }, alive: true, hasAmulet: true, disposition: 'hostile' },
    ],
    [
      'friendly without the amulet',
      { hp: { current: 9, max: 9 }, alive: true, hasAmulet: false, disposition: 'friendly' },
    ],
    [
      'defeated',
      { hp: { current: 0, max: 9 }, alive: false, hasAmulet: false, disposition: 'hostile' },
    ],
  ])('returns a valid response for a %s goblin', (_, goblin) => {
    const response = fallbackTurn(turnRequest({ context: startContext({ goblin }) }));

    expect(GameMasterResponseSchema.safeParse(response).success).toBe(true);
  });
});
