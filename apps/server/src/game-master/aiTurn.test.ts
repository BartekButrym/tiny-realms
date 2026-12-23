import { GM_LIMITS } from '@tiny-realms/shared';
import { describe, expect, it } from 'vitest';
import { AiTurnSchema, validateReply } from './aiTurn';
import { goblinAiTurn, PERSUADE } from './testFixtures';

const validateAiTurn = (raw: unknown) => validateReply(AiTurnSchema, raw);

function expectRejected(raw: unknown): void {
  const result = validateAiTurn(raw);
  expect(result.ok).toBe(false);
}

describe('AiTurnSchema', () => {
  it('accepts a well-formed reply', () => {
    const result = validateAiTurn(goblinAiTurn());

    expect(result).toEqual({ ok: true, value: goblinAiTurn() });
  });

  it('accepts a reply without options or a proposed check', () => {
    expect(validateAiTurn(goblinAiTurn({ options: [], proposedCheck: null })).ok).toBe(true);
  });

  it('trims narration and option labels', () => {
    const result = validateAiTurn(
      goblinAiTurn({
        narration: '  Hej!  ',
        options: [{ label: ' I am going. ', action: 'end_dialogue' }],
      }),
    );

    expect(result.ok && result.value.narration).toBe('Hej!');
    expect(result.ok && result.value.options[0]?.label).toBe('I am going.');
  });

  it.each([
    ['null', null],
    ['a string instead of an object', 'The goblin laughs.'],
    ['an array', [goblinAiTurn()]],
  ])('rejects %s', (_, raw) => {
    expectRejected(raw);
  });

  it('rejects a reply with a missing field', () => {
    const { narration: _narration, ...withoutNarration } = goblinAiTurn();
    expectRejected(withoutNarration);
  });

  it('rejects a missing proposedCheck (null is required to say "no check")', () => {
    const { proposedCheck: _check, ...withoutCheck } = goblinAiTurn();
    expectRejected(withoutCheck);
  });

  it('rejects an action that is not a key', () => {
    for (const action of ['', 'x'.repeat(81), { type: 'end_dialogue' }]) {
      expectRejected({ ...goblinAiTurn(), options: [{ label: 'Go on.', action }] });
    }
  });

  it('rejects an unknown speaker and emotion', () => {
    expectRejected({ ...goblinAiTurn(), speaker: 'dragon' });
    expectRejected({ ...goblinAiTurn(), emotion: 'ecstatic' });
  });

  it.each([
    ['hp', { hp: 0 }],
    ['an item grant', { grantItem: 'ranger_amulet' }],
    ['a quest status', { questStatus: 'completed' }],
    ['a roll result', { roll: { natural: 20 } }],
  ])('rejects a reply that tries to set %s', (_, extra) => {
    expectRejected({ ...goblinAiTurn(), ...extra });
  });

  it('rejects a proposed check with its own ability or DC (the engine sets them)', () => {
    expectRejected({
      ...goblinAiTurn(),
      proposedCheck: { action: PERSUADE, reason: 'Easy.', difficultyClass: 2 },
    });
    expectRejected({
      ...goblinAiTurn(),
      proposedCheck: { action: PERSUADE, reason: 'Easy.', ability: 'strength' },
    });
  });

  it('rejects an empty or too long narration', () => {
    expectRejected(goblinAiTurn({ narration: '   ' }));
    expectRejected(goblinAiTurn({ narration: 'a'.repeat(GM_LIMITS.narration + 1) }));
  });

  it('rejects too many options and too long labels', () => {
    const option = { label: 'Continue.', action: 'continue_dialogue' };
    expectRejected(
      goblinAiTurn({ options: Array.from({ length: GM_LIMITS.options + 1 }, () => option) }),
    );
    expectRejected(
      goblinAiTurn({
        options: [{ label: 'x'.repeat(GM_LIMITS.optionLabel + 1), action: 'end_dialogue' }],
      }),
    );
  });

  it('reports what is wrong', () => {
    const result = validateAiTurn({ ...goblinAiTurn(), emotion: 'ecstatic' });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.issues).toContain('emotion');
  });
});
