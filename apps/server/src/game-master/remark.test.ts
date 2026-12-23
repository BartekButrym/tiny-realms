import type { GameMasterRemarkRequest, RemarkSubject } from '@tiny-realms/shared';
import { describe, expect, it, vi } from 'vitest';
import type { GameMasterProvider } from './provider';
import { AiRemarkSchema, buildRemarkPrompt, remarkSystemPrompt } from './remark';
import { GameMasterService } from './service';
import { goblinAiTurn, questFact, startContext, turnRequest } from './testFixtures';

function remarkRequest(about: RemarkSubject, quests = [questFact()]): GameMasterRemarkRequest {
  const { availableActions: _, ...context } = startContext({ companion: 'following', quests });
  return { language: 'en', about, context };
}
const HEALING: RemarkSubject = { type: 'healing', outcome: 'failure', attemptsLeft: 0 };
const LAKE: RemarkSubject = { type: 'region', regionId: 'mirror_lake' };

const serviceWith = (complete: GameMasterProvider['complete'], timeoutMs?: number) =>
  new GameMasterService({ provider: { name: 'fake', complete }, ...(timeoutMs && { timeoutMs }) });

describe('buildRemarkPrompt', () => {
  it('tells the result of a roll the engine has made', () => {
    const prompt = buildRemarkPrompt(remarkRequest(HEALING));
    expect(prompt).toContain('Mira walks with the hero as a companion.');
    expect(prompt).toContain('The engine rolled: FAILURE. Those were her last herbs');
    expect(prompt).not.toContain('Allowed actions');
  });

  it('knows places, quests and wounds', () => {
    expect(buildRemarkPrompt(remarkRequest(LAKE))).toContain('come to Mirror Lake');
    const quest = remarkRequest({ type: 'quest', questId: 'lost_amulet' });
    expect(buildRemarkPrompt(quest)).toContain('"The lost amulet" has just got as far');
    const wound = remarkRequest({ type: 'wound', canHeal: false });
    expect(buildRemarkPrompt(wound)).toContain('no herbs left');
  });
});

describe('GameMasterService.remark', () => {
  it('asks for a short text of Mira and nothing else', async () => {
    const complete = vi.fn(async () => ({ text: 'Mind the crab-sized holes in the pier.' }));
    const quests = [questFact({ questId: 'crab_trouble' })];
    const result = await serviceWith(complete).remark(remarkRequest(LAKE, quests));
    expect(result.response).toEqual({
      source: 'ai',
      text: 'Mind the crab-sized holes in the pier.',
    });
    expect(complete).toHaveBeenCalledWith(
      expect.objectContaining({ system: remarkSystemPrompt('en'), outputSchema: AiRemarkSchema }),
      expect.anything(),
    );
  });

  it.each([
    ['a state change', { text: 'Done!', healed: 20 }],
    ['a made-up amount', { text: 'There, 25 HP back!' }],
    ['a quest the hero has not heard of', { text: 'A ghost weeps in the fen.' }],
    ['a text over the limit', { text: 'x'.repeat(161) }],
    ['no words', { text: ' ' }],
  ])('leaves it to her static words for %s', async (_, reply) => {
    const result = await serviceWith(async () => reply).remark(remarkRequest(LAKE));
    expect(result.response).toEqual({ source: 'fallback' });
    expect(result.fallback?.reason).toBe('invalid_response');
  });

  it('gives up on a slow model', async () => {
    const service = serviceWith(() => new Promise(() => {}), 20);
    expect((await service.remark(remarkRequest(LAKE))).fallback?.reason).toBe('timeout');
  });

  it('gives way to a conversation', async () => {
    const release: ((value: unknown) => void)[] = [];
    const service = serviceWith(() => new Promise((resolve) => release.push(resolve)));
    const talk = service.respond(turnRequest());
    expect((await service.remark(remarkRequest(LAKE))).fallback?.reason).toBe('busy');
    release[0]?.(goblinAiTurn());
    await talk;

    const remark = service.remark(remarkRequest(LAKE));
    const other = service.respond(turnRequest());
    release[1]?.({ text: 'Hush.' });
    release[2]?.(goblinAiTurn());
    expect((await remark).response.source).toBe('ai');
    expect((await other).response.source).toBe('ai');
  });
});
