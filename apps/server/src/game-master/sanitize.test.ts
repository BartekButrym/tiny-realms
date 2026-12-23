import { actionKey, GM_LIMITS } from '@tiny-realms/shared';
import { describe, expect, it } from 'vitest';
import type { AiTurn } from './aiTurn';
import { buildTurnPrompt } from './prompt';
import { arrangeOptions, END_DIALOGUE_LABELS, reviewAiTurn } from './sanitize';
import { FIGHT, goblinAiTurn, questFact, startContext, STEAL, turnRequest } from './testFixtures';

function review(turn: Partial<AiTurn>, request = turnRequest()) {
  return reviewAiTurn(goblinAiTurn(turn), request, buildTurnPrompt(request));
}

function accepted(turn: Partial<AiTurn>, request = turnRequest()) {
  const result = review(turn, request);
  if (!result.ok) throw new Error(result.issues);
  return result.response;
}

const keys = (turn: Partial<AiTurn>) =>
  accepted(turn).options.map(({ action }) => actionKey(action));

describe('options', () => {
  it('turns the keys the model picked into the actions of the request', () => {
    expect(accepted({}).options[0]).toEqual({
      id: '1-attempt-approach',
      label: 'That amulet belongs to the ranger. Give it back.',
      action: { type: 'attempt_approach', questId: 'lost_amulet', approachId: 'persuade_goblin' },
    });
  });

  it('always allows more talk and adds a way out', () => {
    const options = [{ label: 'Tell me about the ruins.', action: 'continue_dialogue' }];
    expect(keys({ options })).toEqual(['continue_dialogue', 'end_dialogue']);
    expect(keys({ options: [] })).toEqual(['end_dialogue']);
  });

  it('keeps one option per engine action', () => {
    const options = [
      { label: 'Attack!', action: FIGHT },
      { label: 'Attack again!', action: FIGHT },
      { label: 'Enough.', action: 'end_dialogue' },
    ];
    expect(accepted({ options }).options.map(({ label }) => label)).toEqual(['Attack!', 'Enough.']);
  });

  it('adds the way out within the option limit', () => {
    const many = Array.from({ length: GM_LIMITS.options }, (_, index) => ({
      label: `Question ${index}`,
      action: { type: 'continue_dialogue' } as const,
    }));
    const options = arrangeOptions(many, 'en');
    expect(options).toHaveLength(GM_LIMITS.options);
    expect(options.at(-1)?.label).toBe(END_DIALOGUE_LABELS.en);
    expect(new Set(options.map(({ id }) => id)).size).toBe(options.length);
  });
});

describe('proposed check', () => {
  it('has the ability and DC of the engine', () => {
    const proposedCheck = { action: STEAL, reason: 'The goblin is dozing.' };
    expect(accepted({ proposedCheck }).proposedCheck).toEqual({
      questId: 'lost_amulet',
      approachId: 'steal_amulet',
      ability: 'dexterity',
      difficultyClass: 13,
      reason: 'The goblin is dozing.',
    });
  });

  it('is refused for an action without a roll or outside the list', () => {
    expect(review({ proposedCheck: { action: FIGHT, reason: 'Fight!' } }).ok).toBe(false);
    const action = 'attempt_approach:silent_mine:collapse_shaft';
    expect(review({ proposedCheck: { action, reason: 'Try it.' } }).ok).toBe(false);
  });
});

describe('a reply that breaks the rules of the conversation', () => {
  it('may be voiced by the narrator, but not by another character', () => {
    expect(review({ speaker: 'narrator' }).ok).toBe(true);
    expect(review({ speaker: 'ranger' }).ok).toBe(false);
  });

  it.each([
    ['made up', 'give_amulet'],
    ['of another character', 'turn_in_quest:lost_amulet'],
    ['of a quest the hero has not heard of', 'accept_quest:silent_mine'],
  ])('is rejected for an action %s', (_, action) => {
    expect(review({ options: [{ label: 'Take it.', action }] }).ok).toBe(false);
  });

  it('is rejected for an action the engine does not allow any more', () => {
    const request = turnRequest({ context: startContext({ disposition: 'hostile' }) });
    expect(review({ proposedCheck: null }, request).ok).toBe(false);
  });

  it.each([
    'Here, take 500 coins and go!',
    'You feel stronger: +50 XP.',
    'The bite costs you 7 hit points.',
    'Level 5! Well done.',
  ])('is rejected for a made-up amount: %s', (narration) => {
    expect(review({ narration, options: [], proposedCheck: null }).ok).toBe(false);
  });

  it('may repeat an amount from the facts', () => {
    const hero = { hp: { current: 9, max: 20 }, coins: 8, items: [] };
    const request = turnRequest({ context: startContext({ hero }) });
    const turn = { options: [], proposedCheck: null };
    expect(review({ ...turn, narration: 'You have 8 coins! Give!' }, request).ok).toBe(true);
    expect(review({ ...turn, narration: 'You have 80 coins! Give!' }, request).ok).toBe(false);
  });

  it.each([
    'A cyclops sits in the mine, they say.',
    'Mira is stuck out in the fen.',
    'A Ghost weeps at night.',
  ])('is rejected for giving away a quest: %s', (narration) => {
    expect(review({ narration }).ok).toBe(false);
    expect(review({ options: [{ label: narration, action: 'end_dialogue' }] }).ok).toBe(false);
  });

  it('may speak of what the facts have', () => {
    const context = startContext({ companion: 'following' });
    const turn = { narration: 'Who is that Mira?', options: [], proposedCheck: null };
    expect(review(turn, turnRequest({ context })).ok).toBe(true);
    const quests = [questFact({ questId: 'fen_lights', status: 'available' })];
    const mira = turnRequest({ npcId: 'mira', context: startContext({ quests }) });
    expect(review({ ...turn, speaker: 'mira', narration: 'A ghost?' }, mira).ok).toBe(true);
    // Only whole words count.
    expect(review({ ...turn, narration: 'Admirable ghostly gloom!' }).ok).toBe(true);
  });
});
