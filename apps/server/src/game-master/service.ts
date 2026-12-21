import {
  GameMasterResponseSchema,
  type GameMasterResponse,
  type GameMasterTurnRequest,
} from '@tiny-realms/shared';
import { z } from 'zod';
import { AiTurnSchema, validateAiTurn } from './aiTurn';
import { fallbackTurn } from './fallback';
import { buildTurnPrompt, GAME_MASTER_SYSTEM_PROMPT } from './prompt';
import type { GameMasterProvider } from './provider';
import { reviewAiTurn } from './sanitize';

export const DEFAULT_GAME_MASTER_TIMEOUT_MS = 12_000;
export const DEFAULT_MAX_CONCURRENT_REQUESTS = 2;

/** Why a turn was answered by the static fallback instead of the AI. */
export type FallbackReason =
  /** No provider is configured. */
  | 'ai_disabled'
  /** Too many model calls are already in flight. */
  | 'busy'
  | 'timeout'
  /** The provider threw: network, HTTP status, refusal, truncated or non-JSON reply. */
  | 'provider_error'
  /** The reply did not match the schema or broke a conversation rule. */
  | 'invalid_response';

export type GameMasterTurnResult =
  | { readonly response: GameMasterResponse; readonly fallback: null }
  | {
      readonly response: GameMasterResponse;
      readonly fallback: {
        readonly reason: FallbackReason;
        /** Validation problems or the provider's error, for logs only. */
        readonly detail?: unknown;
      };
    };

export type GameMasterServiceOptions = {
  /** null turns the AI off: every turn uses the static fallback. */
  readonly provider: GameMasterProvider | null;
  readonly timeoutMs?: number;
  readonly maxConcurrentRequests?: number;
};

class GameMasterTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`The Game Master did not answer within ${timeoutMs} ms`);
    this.name = 'GameMasterTimeoutError';
  }
}

/**
 * Runs `task` with an abort signal that fires after `timeoutMs`. The returned promise settles
 * at the deadline even if the task ignores the signal.
 */
async function withTimeout<T>(task: (signal: AbortSignal) => Promise<T>, timeoutMs: number) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new GameMasterTimeoutError(timeoutMs));
    }, timeoutMs);
  });
  try {
    return await Promise.race([task(controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The AI Game Master (GDD 5). It turns a validated request into a prompt, asks the provider for
 * a structured reply, validates the reply with Zod, applies the action allowlist and returns
 * narration and options. It never touches game state: options and check proposals only name
 * actions that the engine may later apply under its own rules.
 *
 * `respond` never throws and always returns a valid response. Whatever goes wrong with the model
 * (no provider, timeout, error, invalid reply) the player gets the static fallback, so the
 * quest can always be finished.
 */
export class GameMasterService {
  private readonly provider: GameMasterProvider | null;
  private readonly timeoutMs: number;
  private readonly maxConcurrentRequests: number;
  private inFlight = 0;

  constructor(options: GameMasterServiceOptions) {
    this.provider = options.provider;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_GAME_MASTER_TIMEOUT_MS;
    this.maxConcurrentRequests = options.maxConcurrentRequests ?? DEFAULT_MAX_CONCURRENT_REQUESTS;
  }

  /** Whether turns are sent to a model at all. */
  get aiEnabled(): boolean {
    return this.provider !== null;
  }

  async respond(request: GameMasterTurnRequest): Promise<GameMasterTurnResult> {
    const provider = this.provider;
    if (provider === null) return this.fallback(request, 'ai_disabled');
    if (this.inFlight >= this.maxConcurrentRequests) return this.fallback(request, 'busy');

    let raw: unknown;
    this.inFlight += 1;
    try {
      raw = await withTimeout(
        (signal) =>
          provider.complete(
            {
              system: GAME_MASTER_SYSTEM_PROMPT,
              prompt: buildTurnPrompt(request),
              outputSchema: AiTurnSchema,
            },
            { signal },
          ),
        this.timeoutMs,
      );
    } catch (error: unknown) {
      const reason = error instanceof GameMasterTimeoutError ? 'timeout' : 'provider_error';
      return this.fallback(request, reason, error);
    } finally {
      this.inFlight -= 1;
    }

    const validation = validateAiTurn(raw);
    if (!validation.ok) return this.fallback(request, 'invalid_response', validation.issues);

    const review = reviewAiTurn(validation.turn, request);
    if (!review.ok) return this.fallback(request, 'invalid_response', review.issues);

    // The allowlist cannot produce an invalid response, but the contract is checked anyway.
    const checked = GameMasterResponseSchema.safeParse(review.response);
    if (!checked.success) {
      return this.fallback(request, 'invalid_response', z.prettifyError(checked.error));
    }
    return { response: checked.data, fallback: null };
  }

  private fallback(
    request: GameMasterTurnRequest,
    reason: FallbackReason,
    detail?: unknown,
  ): GameMasterTurnResult {
    return { response: fallbackTurn(request), fallback: { reason, detail } };
  }
}
