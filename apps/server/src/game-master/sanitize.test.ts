import { GM_LIMITS } from '@tiny-realms/shared';
import { describe, expect, it } from 'vitest';
import {
  END_DIALOGUE_LABEL,
  filterOptions,
  resolveProposedCheck,
  reviewAiTurn,
  type DraftOption,
} from './sanitize';
import { goblinAiTurn, GOBLIN_ACTIONS, startContext, turnRequest } from './testFixtures';

const goblinContext = startContext({
  quest: { status: 'active' },
  availableActions: GOBLIN_ACTIONS,
});

describe('filterOptions', () => {
  it('drops engine actions the engine does not allow now', () => {
    const options = filterOptions(
      [
        { label: 'I give back the amulet.', action: 'return_amulet' },
        { label: 'Attack!', action: 'start_combat' },
      ],
      goblinContext,
    );

    expect(options.map((option) => option.action)).toEqual(['start_combat', 'end_dialogue']);
  });

  it('always keeps dialogue actions', () => {
    const options = filterOptions(
      [{ label: 'Opowiedz mi o ruinach.', action: 'continue_dialogue' }],
      startContext(),
    );

    expect(options.map((option) => option.action)).toEqual(['continue_dialogue', 'end_dialogue']);
  });

  it('keeps one option per engine action', () => {
    const options = filterOptions(
      [
        { label: 'Attack!', action: 'start_combat' },
        { label: 'Jeszcze raz atak!', action: 'start_combat' },
        { label: 'Koniec.', action: 'end_dialogue' },
      ],
      goblinContext,
    );

    expect(options.map((option) => option.label)).toEqual(['Attack!', 'Koniec.']);
  });

  it('adds an exit option within the option limit', () => {
    const many: DraftOption[] = Array.from({ length: GM_LIMITS.options }, (_, index) => ({
      label: `Pytanie ${index}`,
      action: 'continue_dialogue',
    }));

    const options = filterOptions(many, goblinContext);

    expect(options).toHaveLength(GM_LIMITS.options);
    expect(options.at(-1)).toMatchObject({ label: END_DIALOGUE_LABEL, action: 'end_dialogue' });
  });

  it('gives every option a unique id', () => {
    const options = filterOptions(goblinAiTurn().options, goblinContext);

    expect(new Set(options.map((option) => option.id)).size).toBe(options.length);
    expect(options[0]?.id).toBe('1-persuade-goblin');
  });
});

describe('resolveProposedCheck', () => {
  it('copies the ability and DC from the engine context', () => {
    const check = resolveProposedCheck(
      { action: 'steal_amulet', reason: 'Goblin drzemie.' },
      goblinContext,
    );

    expect(check).toEqual({
      action: 'steal_amulet',
      ability: 'dexterity',
      difficultyClass: 13,
      reason: 'Goblin drzemie.',
    });
  });

  it('drops a proposal for an action the engine does not allow now', () => {
    const hostile = startContext({
      availableActions: [
        { action: 'steal_amulet', check: { ability: 'dexterity', difficultyClass: 13 } },
      ],
    });

    expect(
      resolveProposedCheck({ action: 'persuade_goblin', reason: 'Maybe?' }, hostile),
    ).toBeNull();
  });
});

describe('reviewAiTurn', () => {
  it('turns a valid AI turn into an "ai" response', () => {
    const review = reviewAiTurn(goblinAiTurn(), turnRequest());

    expect(review.ok).toBe(true);
    expect(review.ok && review.response).toMatchObject({
      source: 'ai',
      speaker: 'goblin',
      proposedCheck: { action: 'persuade_goblin', ability: 'charisma', difficultyClass: 12 },
    });
  });

  it('lets the narrator speak in any conversation', () => {
    expect(reviewAiTurn(goblinAiTurn({ speaker: 'narrator' }), turnRequest()).ok).toBe(true);
  });

  it('rejects a reply voiced by the other character', () => {
    const review = reviewAiTurn(goblinAiTurn({ speaker: 'ranger' }), turnRequest());

    expect(review.ok).toBe(false);
  });
});
