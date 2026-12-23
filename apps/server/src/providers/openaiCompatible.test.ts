import { describe, expect, it, vi } from 'vitest';
import { AiTurnSchema } from '../game-master/aiTurn';
import { AiRemarkSchema } from '../game-master/remark';
import { GameMasterProviderError } from '../game-master/provider';
import {
  OpenAICompatibleGameMasterProvider,
  readChatReply,
  responseJsonSchema,
} from './openaiCompatible';

const SECRET = 'gsk_test_secret_value';
const reply = {
  speaker: 'goblin',
  narration: 'Grrr!',
  emotion: 'hostile',
  options: [],
  proposedCheck: null,
};
const completion = (content: string | null, extra: Record<string, unknown> = {}) => ({
  choices: [{ finish_reason: 'stop', message: { content, ...extra } }],
});
const request = {
  system: 'You are the GM.',
  prompt: 'The hero talks.',
  outputSchema: AiTurnSchema,
};

function fakeFetch(status: number, body: unknown) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
}

/** Every object node: what strict structured outputs require of it. */
function objectNodes(node: unknown): Record<string, unknown>[] {
  if (Array.isArray(node)) return node.flatMap(objectNodes);
  if (node === null || typeof node !== 'object') return [];
  const children = Object.values(node).flatMap(objectNodes);
  return 'properties' in node ? [node as Record<string, unknown>, ...children] : children;
}

describe('responseJsonSchema', () => {
  it.each([
    ['a turn', AiTurnSchema, 3],
    ['a remark', AiRemarkSchema, 1],
  ])('fits strict mode for %s: closed objects, every property required', (_, output, count) => {
    const schema = responseJsonSchema(output);
    const objects = objectNodes(schema);
    expect(objects.length).toBeGreaterThanOrEqual(count);
    for (const object of objects) {
      expect(object.additionalProperties).toBe(false);
      expect(new Set(object.required as string[])).toEqual(
        new Set(Object.keys(object.properties as object)),
      );
    }
  });

  it('leaves out size limits, which Zod still checks on the server', () => {
    const text = JSON.stringify(responseJsonSchema(AiTurnSchema));
    expect(text).not.toMatch(/maxLength|minLength|maxItems|\$schema/);
    expect(text).toContain('"enum"');
  });
});

describe('readChatReply', () => {
  it('parses the JSON reply', () => {
    expect(readChatReply(completion(JSON.stringify(reply)))).toEqual(reply);
  });

  it('throws a provider error for refusals, cut-off, empty and non-JSON replies', () => {
    const code = (raw: unknown) => {
      try {
        readChatReply(raw);
      } catch (error) {
        return error instanceof GameMasterProviderError ? error.code : 'other';
      }
      return 'none';
    };
    expect(code(completion(null, { refusal: 'No.' }))).toBe('refusal');
    expect(code({ choices: [{ finish_reason: 'length', message: { content: '{"a"' } }] })).toBe(
      'truncated',
    );
    expect(code(completion('   '))).toBe('empty_reply');
    expect(code(completion('Sure! Here you go'))).toBe('invalid_json');
    expect(code({ error: 'nope' })).toBe('empty_reply');
  });
});

describe('OpenAICompatibleGameMasterProvider', () => {
  const options = {
    baseUrl: 'https://api.groq.com/openai/v1/',
    model: 'openai/gpt-oss-120b',
    apiKey: SECRET,
  };

  it('sends a strict structured-output chat request with the key as a bearer token', async () => {
    const fetchFn = fakeFetch(200, completion(JSON.stringify(reply)));
    const provider = new OpenAICompatibleGameMasterProvider(options, fetchFn);
    const signal = new AbortController().signal;

    await expect(provider.complete(request, { signal })).resolves.toEqual(reply);

    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect(init?.signal).toBe(signal);
    expect(new Headers(init?.headers).get('authorization')).toBe(`Bearer ${SECRET}`);
    const body = JSON.parse(String(init?.body));
    expect(body).toMatchObject({
      model: 'openai/gpt-oss-120b',
      messages: [
        { role: 'system', content: 'You are the GM.' },
        { role: 'user', content: 'The hero talks.' },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'game_master_turn', strict: true },
      },
    });
  });

  it('sends no authorization header without a key (a local server)', async () => {
    const fetchFn = fakeFetch(200, completion(JSON.stringify(reply)));
    const provider = new OpenAICompatibleGameMasterProvider(
      { baseUrl: 'http://localhost:11434/v1', model: 'gpt-oss:20b' },
      fetchFn,
    );
    await provider.complete(request, { signal: new AbortController().signal });
    expect(new Headers(fetchFn.mock.calls[0]?.[1]?.headers).has('authorization')).toBe(false);
  });

  it('fails on an HTTP error without the key or the body in the message', async () => {
    const provider = new OpenAICompatibleGameMasterProvider(
      options,
      fakeFetch(401, { error: { message: `Invalid API Key ${SECRET}` } }),
    );
    const failure = provider.complete(request, { signal: new AbortController().signal });
    await expect(failure).rejects.toThrow('The model API answered with HTTP 401');
    await expect(failure).rejects.not.toThrow(SECRET);
  });
});
