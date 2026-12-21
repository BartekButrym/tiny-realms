import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { BetaMessage } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import {
  GameMasterProviderError,
  type GameMasterCompletionRequest,
  type GameMasterProvider,
} from '../game-master/provider';

export const DEFAULT_ANTHROPIC_MODEL = 'claude-opus-5-5';

/**
 * Thinking tokens count toward `max_tokens`; the reply itself is short and its length is
 * capped by the schema, so this only has to leave room for a little reasoning.
 */
const MAX_TOKENS = 4_000;

export type AnthropicProviderOptions = {
  readonly model: string;
  /** Per-request SDK timeout; the service enforces its own deadline as well. */
  readonly timeoutMs: number;
};

/**
 * Reads the structured reply out of a message. Returns the parsed JSON (still unvalidated)
 * or throws a `GameMasterProviderError` when there is nothing usable.
 */
export function readStructuredReply(
  message: Pick<BetaMessage, 'stop_reason' | 'content'>,
): unknown {
  if (message.stop_reason === 'refusal') {
    throw new GameMasterProviderError('refusal', 'The model declined to answer');
  }
  if (message.stop_reason === 'max_tokens') {
    throw new GameMasterProviderError('truncated', 'The reply was cut off at max_tokens');
  }
  const text = message.content
    .flatMap((block) => (block.type === 'text' ? [block.text] : []))
    .join('');
  if (text.trim() === '') throw new GameMasterProviderError('empty_reply', 'The reply has no text');
  try {
    return JSON.parse(text);
  } catch {
    throw new GameMasterProviderError('invalid_json', 'The reply is not valid JSON');
  }
}

/**
 * Game Master provider backed by the Claude API (Messages API with structured outputs). This is
 * the only file that knows about Anthropic; swap it for another `GameMasterProvider` to change
 * the vendor.
 */
export class AnthropicGameMasterProvider implements GameMasterProvider {
  readonly name = 'anthropic';

  constructor(
    private readonly client: Anthropic,
    private readonly options: AnthropicProviderOptions,
  ) {}

  /**
   * Creates the SDK client. Credentials come from the environment: `ANTHROPIC_API_KEY`, or a
   * profile saved by `ant auth login`. One retry fits inside the service's deadline.
   */
  static fromEnvironment(options: AnthropicProviderOptions): AnthropicGameMasterProvider {
    const client = new Anthropic({ maxRetries: 1, timeout: options.timeoutMs });
    return new AnthropicGameMasterProvider(client, options);
  }

  async complete(
    request: GameMasterCompletionRequest,
    { signal }: { signal: AbortSignal },
  ): Promise<unknown> {
    const message = await this.client.beta.messages.create(
      {
        model: this.options.model,
        max_tokens: MAX_TOKENS,
        system: request.system,
        messages: [{ role: 'user', content: request.prompt }],
        // Short in-character replies: low effort keeps latency and cost down.
        output_config: { effort: 'low', format: betaZodOutputFormat(request.outputSchema) },
        // If the model declines for policy reasons, the API retries on its default fallback
        // model; on models without fallbacks the request simply runs as is.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      },
      { signal },
    );
    return readStructuredReply(message);
  }
}
