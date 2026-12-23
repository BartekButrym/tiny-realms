import { GameMasterResponseSchema } from '@tiny-realms/shared';
import { describe, expect, it, vi } from 'vitest';
import { AiTurnSchema } from './aiTurn';
import { systemPrompt } from './prompt';
import type { GameMasterCompletionRequest, GameMasterProvider } from './provider';
import { GameMasterService } from './service';
import { goblinAiTurn, turnRequest } from './testFixtures';

type Complete = GameMasterProvider['complete'];

function provider(
  complete: Complete,
): GameMasterProvider & { complete: ReturnType<typeof vi.fn<Complete>> } {
  return { name: 'fake', complete: vi.fn<Complete>(complete) };
}

/** A provider that never answers but reports when it is aborted. */
function hangingProvider(onAbort: () => void): GameMasterProvider {
  return provider(
    (_request, { signal }) =>
      new Promise<unknown>(() => {
        signal.addEventListener('abort', onAbort);
      }),
  );
}

describe('GameMasterService', () => {
  it('returns the AI reply after validation and the allowlist', async () => {
    const fake = provider(async () => goblinAiTurn());
    const service = new GameMasterService({ provider: fake });

    const result = await service.respond(turnRequest());

    expect(result.fallback).toBeNull();
    expect(result.response).toMatchObject({
      source: 'ai',
      narration: goblinAiTurn().narration,
    });
    expect(GameMasterResponseSchema.safeParse(result.response).success).toBe(true);
  });

  it('sends the system prompt, the turn context and the output schema', async () => {
    const fake = provider(async () => goblinAiTurn());
    const service = new GameMasterService({ provider: fake });

    await service.respond(
      turnRequest({ trigger: { type: 'talk', playerMessage: 'Hand over the amulet!' } }),
    );

    const [request] = fake.complete.mock.calls[0] ?? [];
    expect(request).toMatchObject<Partial<GameMasterCompletionRequest>>({
      system: systemPrompt('goblin', 'en'),
      outputSchema: AiTurnSchema,
    });
    expect(request?.prompt).toContain('<player_message>Hand over the amulet!</player_message>');
    expect(request?.prompt).toContain('persuade_goblin');
  });

  it('uses the fallback when no provider is configured', async () => {
    const service = new GameMasterService({ provider: null });

    const result = await service.respond(turnRequest());

    expect(service.aiEnabled).toBe(false);
    expect(result.response.source).toBe('fallback');
    expect(result.fallback?.reason).toBe('ai_disabled');
  });

  it('uses the fallback when the provider throws', async () => {
    const error = new Error('503 Service Unavailable');
    const service = new GameMasterService({ provider: provider(() => Promise.reject(error)) });

    const result = await service.respond(turnRequest());

    expect(result.response.source).toBe('fallback');
    expect(result.fallback).toEqual({ reason: 'provider_error', detail: error });
  });

  it('uses the fallback and aborts the call after the timeout', async () => {
    const onAbort = vi.fn();
    const service = new GameMasterService({ provider: hangingProvider(onAbort), timeoutMs: 20 });

    const result = await service.respond(turnRequest());

    expect(result.response.source).toBe('fallback');
    expect(result.fallback?.reason).toBe('timeout');
    expect(onAbort).toHaveBeenCalledOnce();
  });

  it.each([
    ['not an object', 'The goblin laughs.'],
    [
      'an unknown action',
      { ...goblinAiTurn(), options: [{ label: 'Bierz!', action: 'give_amulet' }] },
    ],
    ['a state change', { ...goblinAiTurn(), playerHp: 0 }],
    ['a made-up reward', { ...goblinAiTurn(), narration: 'Take 500 coins!' }],
    ['an unknown quest', { ...goblinAiTurn(), narration: 'A cyclops holds the mine.' }],
  ])('uses the fallback for a reply with %s', async (_, reply) => {
    const service = new GameMasterService({ provider: provider(async () => reply) });

    const result = await service.respond(turnRequest());

    expect(result.response.source).toBe('fallback');
    expect(result.fallback?.reason).toBe('invalid_response');
  });

  it('uses the fallback for a reply voiced by the wrong character', async () => {
    const service = new GameMasterService({
      provider: provider(async () => goblinAiTurn({ speaker: 'ranger' })),
    });

    const result = await service.respond(turnRequest());

    expect(result.fallback?.reason).toBe('invalid_response');
  });

  it('limits concurrent model calls and frees the slot afterwards', async () => {
    let release: (value: unknown) => void = () => {};
    const fake = provider(() => new Promise((resolve) => (release = resolve)));
    const service = new GameMasterService({ provider: fake, maxConcurrentRequests: 1 });

    const first = service.respond(turnRequest());
    const second = await service.respond(turnRequest());
    release(goblinAiTurn());

    expect(second.fallback?.reason).toBe('busy');
    expect((await first).response.source).toBe('ai');
    fake.complete.mockResolvedValueOnce(goblinAiTurn());
    expect((await service.respond(turnRequest())).response.source).toBe('ai');
  });
});
