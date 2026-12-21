import type { z } from 'zod';

/** One structured-output request to a language model. */
export type GameMasterCompletionRequest = {
  /** Stable instructions (the Game Master's role). */
  readonly system: string;
  /** The per-turn message: state snapshot, allowed actions, trigger. */
  readonly prompt: string;
  /** The shape the reply must have; providers turn it into their own structured-output format. */
  readonly outputSchema: z.ZodType;
};

/**
 * The seam between the Game Master and a model vendor (GDD 6.2). A provider sends the request
 * and returns the model's reply parsed from JSON, but NOT validated: the service validates it
 * with Zod, so every provider gets the same checks. A provider throws on transport errors,
 * refusals, truncated replies and non-JSON text, and it must stop when `signal` aborts.
 *
 * Replacing the vendor means writing another implementation of this interface; prompts,
 * validation, allowlist and fallbacks stay untouched.
 */
export interface GameMasterProvider {
  /** Short name for logs, e.g. "anthropic". */
  readonly name: string;
  complete(
    request: GameMasterCompletionRequest,
    options: { signal: AbortSignal },
  ): Promise<unknown>;
}

/** A provider-side failure with a short machine-readable code, for logs. */
export class GameMasterProviderError extends Error {
  constructor(
    readonly code: 'refusal' | 'truncated' | 'empty_reply' | 'invalid_json',
    message: string,
  ) {
    super(message);
    this.name = 'GameMasterProviderError';
  }
}
