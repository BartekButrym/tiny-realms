import type Anthropic from '@anthropic-ai/sdk';
import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { describe, expect, it, vi } from 'vitest';
import { AiTurnSchema } from '../game-master/aiTurn';
import { GameMasterProviderError } from '../game-master/provider';
import { goblinAiTurn } from '../game-master/testFixtures';
import { AnthropicGameMasterProvider, readStructuredReply } from './anthropic';

type Reply = Pick<BetaMessage, 'stop_reason' | 'content'>;

function textReply(text: string, stopReason: Reply['stop_reason'] = 'end_turn'): Reply {
  return { stop_reason: stopReason, content: [{ type: 'text', text, citations: null }] };
}

function errorCode(run: () => unknown): string | undefined {
  try {
    run();
  } catch (error: unknown) {
    return error instanceof GameMasterProviderError ? error.code : 'other';
  }
  return undefined;
}

describe('readStructuredReply', () => {
  it('parses the JSON text of the reply without validating it', () => {
    expect(readStructuredReply(textReply('{"anything": 1}'))).toEqual({ anything: 1 });
  });

  it('rejects refusals, truncated, empty and non-JSON replies', () => {
    expect(errorCode(() => readStructuredReply(textReply('{}', 'refusal')))).toBe('refusal');
    expect(errorCode(() => readStructuredReply(textReply('{"narr', 'max_tokens')))).toBe(
      'truncated',
    );
    expect(errorCode(() => readStructuredReply({ stop_reason: 'end_turn', content: [] }))).toBe(
      'empty_reply',
    );
    expect(errorCode(() => readStructuredReply(textReply('Goblin się śmieje.')))).toBe(
      'invalid_json',
    );
  });
});

describe('AnthropicGameMasterProvider', () => {
  it('requests structured output and forwards the abort signal', async () => {
    const create = vi.fn().mockResolvedValue(textReply(JSON.stringify(goblinAiTurn())));
    const client = { beta: { messages: { create } } } as unknown as Anthropic;
    const provider = new AnthropicGameMasterProvider(client, {
      model: 'claude-opus-5-5',
      timeoutMs: 5_000,
    });
    const signal = new AbortController().signal;

    const reply = await provider.complete(
      { system: 'SYSTEM', prompt: 'PROMPT', outputSchema: AiTurnSchema },
      { signal },
    );

    expect(reply).toEqual(goblinAiTurn());
    const [body, options] = create.mock.calls[0] ?? [];
    expect(body).toMatchObject({
      model: 'claude-opus-5-5',
      system: 'SYSTEM',
      messages: [{ role: 'user', content: 'PROMPT' }],
      output_config: { effort: 'low', format: { type: 'json_schema' } },
      fallbacks: 'default',
    });
    expect(options).toEqual({ signal });
  });
});
