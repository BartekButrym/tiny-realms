import { z } from 'zod';
import {
  GameMasterProviderError,
  type GameMasterCompletionRequest,
  type GameMasterProvider,
} from '../game-master/provider';

/**
 * The reply has to fit in this, reasoning included (gpt-oss models think before answering).
 * The schema caps the JSON itself at well under a thousand tokens.
 */
const MAX_COMPLETION_TOKENS = 4_000;

export type OpenAICompatibleProviderOptions = {
  /** E.g. `https://api.groq.com/openai/v1`; `/chat/completions` is appended. */
  readonly baseUrl: string;
  readonly model: string;
  /** Sent as a bearer token; may be absent for a local server such as Ollama. */
  readonly apiKey?: string;
};

/** The part of a Chat Completions reply this provider reads. Anything else is ignored. */
const ChatCompletionSchema = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullish(),
        message: z.object({
          content: z.string().nullish(),
          refusal: z.string().nullish(),
        }),
      }),
    )
    .min(1),
});

/** Length and count limits that strict structured-output modes may not accept. */
const UNSUPPORTED_KEYWORDS = new Set([
  '$schema',
  'minLength',
  'maxLength',
  'minItems',
  'maxItems',
  'pattern',
  'format',
]);

/**
 * Turns the Zod output schema into JSON Schema for `response_format`. Size limits are left
 * out: the vendors differ on them, and the service validates the reply with the full Zod
 * schema anyway, so a reply that breaks them still falls back.
 */
export function responseJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const strip = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(strip);
    if (node === null || typeof node !== 'object') return node;
    return Object.fromEntries(
      Object.entries(node)
        .filter(([key]) => !UNSUPPORTED_KEYWORDS.has(key))
        .map(([key, value]) => [key, strip(value)]),
    );
  };
  const json = strip(z.toJSONSchema(schema));
  if (json === null || typeof json !== 'object' || Array.isArray(json)) {
    throw new Error('The output schema is not an object schema');
  }
  return json as Record<string, unknown>;
}

/** Reads the JSON reply out of a Chat Completions response, or throws a provider error. */
export function readChatReply(raw: unknown): unknown {
  const parsed = ChatCompletionSchema.safeParse(raw);
  if (!parsed.success) {
    throw new GameMasterProviderError('empty_reply', 'The response has no chat choice');
  }
  const [choice] = parsed.data.choices;
  if (!choice) throw new GameMasterProviderError('empty_reply', 'The response has no chat choice');
  if (choice.message.refusal) {
    throw new GameMasterProviderError('refusal', 'The model declined to answer');
  }
  if (choice.finish_reason === 'length') {
    throw new GameMasterProviderError('truncated', 'The reply was cut off at the token limit');
  }
  const text = choice.message.content ?? '';
  if (text.trim() === '') throw new GameMasterProviderError('empty_reply', 'The reply has no text');
  try {
    return JSON.parse(text);
  } catch {
    throw new GameMasterProviderError('invalid_json', 'The reply is not valid JSON');
  }
}

/**
 * Game Master provider for any OpenAI-compatible Chat Completions API: Groq, Google Gemini,
 * OpenRouter, a local Ollama… The vendor is chosen by `baseUrl` and `model` in `.env`.
 * It asks for strict structured output (`json_schema`); the model must support it (on Groq:
 * `openai/gpt-oss-120b` or `openai/gpt-oss-20b`). Uses the built-in `fetch`, no SDK.
 *
 * The API key only goes into the request header: it is never part of an error or a log.
 */
export class OpenAICompatibleGameMasterProvider implements GameMasterProvider {
  readonly name = 'openai-compatible';

  constructor(
    private readonly options: OpenAICompatibleProviderOptions,
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async complete(
    request: GameMasterCompletionRequest,
    { signal }: { signal: AbortSignal },
  ): Promise<unknown> {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (this.options.apiKey) headers.authorization = `Bearer ${this.options.apiKey}`;
    const response = await this.fetchFn(
      `${this.options.baseUrl.replace(/\/+$/, '')}/chat/completions`,
      {
        method: 'POST',
        headers,
        signal,
        body: JSON.stringify({
          model: this.options.model,
          messages: [
            { role: 'system', content: request.system },
            { role: 'user', content: request.prompt },
          ],
          max_completion_tokens: MAX_COMPLETION_TOKENS,
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'game_master_turn',
              strict: true,
              schema: responseJsonSchema(request.outputSchema),
            },
          },
        }),
      },
    );
    if (!response.ok) {
      // The status is enough for the logs; the body may echo the request.
      throw new Error(`The model API answered with HTTP ${response.status}`);
    }
    return readChatReply(await response.json());
  }
}
