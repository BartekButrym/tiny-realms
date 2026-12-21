import { GM_LIMITS } from '@tiny-realms/shared';
import { describe, expect, it } from 'vitest';
import { validateAiTurn } from './aiTurn';
import { goblinAiTurn } from './testFixtures';

function expectRejected(raw: unknown): void {
  const result = validateAiTurn(raw);
  expect(result.ok).toBe(false);
}

describe('validateAiTurn', () => {
  it('accepts a well-formed reply', () => {
    const result = validateAiTurn(goblinAiTurn());

    expect(result).toEqual({ ok: true, turn: goblinAiTurn() });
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

    expect(result.ok && result.turn.narration).toBe('Hej!');
    expect(result.ok && result.turn.options[0]?.label).toBe('I am going.');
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

  it('rejects an action outside the allowlist', () => {
    expectRejected({
      ...goblinAiTurn(),
      options: [{ label: 'Take the amulet.', action: 'give_amulet' }],
    });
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
      proposedCheck: { action: 'persuade_goblin', reason: 'Easy.', difficultyClass: 2 },
    });
    expectRejected({
      ...goblinAiTurn(),
      proposedCheck: { action: 'persuade_goblin', reason: 'Easy.', ability: 'strength' },
    });
  });

  it('rejects a check proposal for an action that has no check', () => {
    expectRejected({
      ...goblinAiTurn(),
      proposedCheck: { action: 'start_combat', reason: 'Fight!' },
    });
  });

  it('rejects an empty or too long narration', () => {
    expectRejected(goblinAiTurn({ narration: '   ' }));
    expectRejected(goblinAiTurn({ narration: 'a'.repeat(GM_LIMITS.narration + 1) }));
  });

  it('rejects too many options and too long labels', () => {
    const option = { label: 'Continue.', action: 'continue_dialogue' as const };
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
