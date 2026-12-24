import { GM_NPC_IDS } from '@tiny-realms/shared';
import { describe, expect, it } from 'vitest';
import type { AiTurn } from './aiTurn';
import { buildTurnPrompt, systemPrompt } from './prompt';
import { buildRemarkPrompt, remarkSystemPrompt } from './remark';
import { END_DIALOGUE_LABELS, reviewAiTurn } from './sanitize';
import { goblinAiTurn, questFact, startContext, turnRequest } from './testFixtures';

const polish = (input: Parameters<typeof turnRequest>[0] = {}) =>
  turnRequest({ language: 'pl', ...input });

function review(narration: string, request = polish()) {
  const turn: AiTurn = goblinAiTurn({ narration, options: [], proposedCheck: null });
  return reviewAiTurn(turn, request, buildTurnPrompt(request));
}

describe('a prompt in Polish', () => {
  it.each(GM_NPC_IDS)('asks %s to write in Polish, without a gender for the hero', (npcId) => {
    const system = systemPrompt(npcId, 'pl');
    expect(system).toContain('natural Polish');
    expect(system).toContain('Address the hero as "ty"');
    expect(system).not.toContain('natural English');
    // The English words for the hero would lead to "wędrowcze" and "przyjacielu".
    expect(system).not.toContain('Say "you", "traveller"');
  });

  it('says in which gender the character speaks', () => {
    expect(systemPrompt('innkeeper', 'pl')).toContain(
      '"Karczmarka Belda" and speaks of itself in the feminine',
    );
    expect(systemPrompt('blacksmith', 'pl')).toContain(
      '"Kowal Brumdar" and speaks of itself in the masculine',
    );
    expect(remarkSystemPrompt('pl')).toContain('"Mira" and speaks of itself in the feminine');
  });

  it('gives the names of what the facts mention, and of nothing else', () => {
    const quests = [questFact({ questId: 'broken_bridge' })];
    const hero = { ...startContext().hero, items: [{ itemId: 'timber', quantity: 2 } as const] };
    const context = startContext({ quests, hero });
    const prompt = buildTurnPrompt(polish({ npcId: 'elder', context }));
    expect(prompt).toContain(
      '"The broken bridge" = "Zawalony most"; bundle of timber = wiązka drewna',
    );
    expect(prompt).not.toContain('Cicha kopalnia');
    expect(prompt).not.toContain('medalion');
    const { availableActions: _, ...facts } = context;
    const about = { type: 'quest', questId: 'broken_bridge' } as const;
    expect(buildRemarkPrompt({ language: 'pl', about, context: facts })).toContain('Zawalony most');
  });

  it('does not give away a quest by its rules', () => {
    for (const npcId of GM_NPC_IDS) {
      const rules = systemPrompt(npcId, 'pl').split('\nLanguage\n')[1] ?? '';
      expect(rules).not.toMatch(/cyklop|medalion|cmentarz|uzdrowiciel|murarz|grzyb/i);
    }
  });
});

describe('a prompt in English', () => {
  it('has nothing of the Polish rules', () => {
    expect(systemPrompt('elder', 'en')).not.toMatch(/Polish|starosta/);
    expect(buildTurnPrompt(turnRequest())).not.toContain('In Polish');
  });
});

describe('the check of a reply in Polish', () => {
  it.each([
    'Masz tu 500 monet i zmykaj!',
    'Czujesz się silniej: +50 punktów doświadczenia.',
    'Ugryzienie zabiera ci 7 PW.',
    'Zdobywasz 30 PD.',
    'Osiągasz poziom 5!',
    'To kosztuje 40 złotych monet.',
  ])('refuses a made-up amount: %s', (narration) => {
    expect(review(narration).ok).toBe(false);
  });

  it('lets an amount from the facts pass', () => {
    const hero = { hp: { current: 9, max: 20 }, coins: 8, items: [] };
    const request = polish({ context: startContext({ hero }) });
    expect(review('Masz 8 monet! Dawaj!', request).ok).toBe(true);
    expect(review('Masz 80 monet! Dawaj!', request).ok).toBe(false);
  });

  it.each([
    'Podobno w kopalni siedzi cyklop.',
    'Ponoć boją się tam cyklopa.',
    'Mirę uwięziło na bagnach.',
    'Nocą na cmentarzu ktoś płacze.',
    'Widziano tam ducha.',
    'Kraby kradną przynętę.',
    'Zapytaj murarzy.',
    'Uważaj na trujące grzyby.',
  ])('refuses to give away a quest: %s', (narration) => {
    expect(review(narration).ok).toBe(false);
  });

  it('knows a word that the English facts have', () => {
    const quests = [questFact({ questId: 'fen_lights', status: 'available' })];
    const request = polish({ context: startContext({ quests, companion: 'following' }) });
    expect(review('Duch? Mirze też się śnił.', request).ok).toBe(true);
  });

  it('leaves innocent words alone', () => {
    expect(review('Śmieję się w duchu. Mój mir domowy, moje drewniane skarby!').ok).toBe(true);
  });

  it('adds the way out in Polish', () => {
    const result = review('Moje!');
    if (!result.ok) throw new Error(result.issues);
    expect(result.response.options.map(({ label }) => label)).toEqual([END_DIALOGUE_LABELS.pl]);
  });
});
