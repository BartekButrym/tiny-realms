import {
  GameMasterRemarkResponseSchema,
  GameMasterResponseSchema,
  type GameMasterRemarkRequest,
  type GameMasterRemarkResponse,
  type GameMasterResponse,
  type GameMasterTurnRequest,
} from '@tiny-realms/shared';
import { z } from 'zod';
import { AiTurnSchema, validateReply } from './aiTurn';
import { buildTurnPrompt, systemPrompt } from './prompt';
import type { GameMasterProvider } from './provider';
import { AiRemarkSchema, buildRemarkPrompt, remarkSystemPrompt, reviewRemark } from './remark';
import { reviewAiTurn } from './sanitize';

export const DEFAULT_GAME_MASTER_TIMEOUT_MS = 12_000;
export const DEFAULT_MAX_CONCURRENT_REQUESTS = 2;
/** The browser waits 4 s for a remark (`REMARK_CLIENT_TIMEOUT_MS`), the way there and back included. */
export const REMARK_TIMEOUT_MS = 3_500;

/** Why a turn was answered by the static fallback instead of the AI. */
export type FallbackReason =
  /** No provider is configured. */
  | 'ai_disabled'
  /** Too many model calls are already in flight. */
  | 'busy'
  | 'timeout'
  /** The provider threw: network, HTTP status, refusal, truncated or non-JSON reply. */
  | 'provider_error'
  /** The reply did not match the schema or the request. */
  | 'invalid_response';

type Fallback = {
  readonly reason: FallbackReason;
  /** Validation problems or the provider's error, for logs only. */
  readonly detail?: unknown;
};

/** An answer for the browser, and why it is not the AI's when it is not. */
export type GameMasterResult<Response> = {
  readonly response: Response | { readonly source: 'fallback' };
  readonly fallback: Fallback | null;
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

type Reply<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly fallback: Fallback };

const noReply = (reason: FallbackReason, detail?: unknown) =>
  ({ ok: false, fallback: { reason, detail } }) as const;

type Review<Response> =
  | { readonly ok: true; readonly response: Response }
  | { readonly ok: false; readonly issues: string };

/** The review of a reply cannot produce an invalid response, but the contract is checked anyway. */
function answer<T, Response>(
  reply: Reply<T>,
  review: (value: T) => Review<Response>,
  contract: z.ZodType<Response>,
): GameMasterResult<Response> {
  const failed = (fallback: Fallback) => ({ response: { source: 'fallback' }, fallback }) as const;
  if (!reply.ok) return failed(reply.fallback);
  const reviewed = review(reply.value);
  if (!reviewed.ok) return failed({ reason: 'invalid_response', detail: reviewed.issues });
  const checked = contract.safeParse(reviewed.response);
  if (!checked.success) {
    return failed({ reason: 'invalid_response', detail: z.prettifyError(checked.error) });
  }
  return { response: checked.data, fallback: null };
}

/**
 * The AI Game Master (GDD 5). It turns a validated request into a prompt, asks the provider for
 * a structured reply, validates the reply with Zod and against the request, and returns
 * narration and options. It never touches game state: options and check proposals only name
 * actions that the engine may later apply under its own rules.
 *
 * `respond` and `remark` never throw and always return a valid response. Whatever goes wrong with the model
 * (no provider, timeout, error, invalid reply) the answer is `fallback`, and the browser shows its
 * static conversation, so the game can always be finished.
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

  /** One turn of a conversation. */
  async respond(request: GameMasterTurnRequest): Promise<GameMasterResult<GameMasterResponse>> {
    const prompt = buildTurnPrompt(request);
    const reply = await this.ask(
      { system: systemPrompt(request.npcId, request.language), prompt },
      AiTurnSchema,
      this.maxConcurrentRequests,
      this.timeoutMs,
    );
    return answer(reply, (turn) => reviewAiTurn(turn, request, prompt), GameMasterResponseSchema);
  }

  /**
   * One line of Mira on the way. Nobody waits for it, so it gives way to conversations: it is only
   * asked for while no other call is in flight, and given up early.
   */
  async remark(
    request: GameMasterRemarkRequest,
  ): Promise<GameMasterResult<GameMasterRemarkResponse>> {
    const prompt = buildRemarkPrompt(request);
    const reply = await this.ask(
      { system: remarkSystemPrompt(request.language), prompt },
      AiRemarkSchema,
      1,
      Math.min(this.timeoutMs, REMARK_TIMEOUT_MS),
    );
    return answer(
      reply,
      (words) => reviewRemark(words, request, prompt),
      GameMasterRemarkResponseSchema,
    );
  }

  /** Asks the model, unless `maxInFlight` calls are already under way, and checks the shape. */
  private async ask<T>(
    texts: { readonly system: string; readonly prompt: string },
    outputSchema: z.ZodType<T>,
    maxInFlight: number,
    timeoutMs: number,
  ): Promise<Reply<T>> {
    const { provider } = this;
    if (provider === null) return noReply('ai_disabled');
    if (this.inFlight >= maxInFlight) return noReply('busy');

    let raw: unknown;
    this.inFlight += 1;
    try {
      raw = await withTimeout(
        (signal) => provider.complete({ ...texts, outputSchema }, { signal }),
        timeoutMs,
      );
    } catch (error: unknown) {
      return noReply(error instanceof GameMasterTimeoutError ? 'timeout' : 'provider_error', error);
    } finally {
      this.inFlight -= 1;
    }
    const validation = validateReply(outputSchema, raw);
    return validation.ok ? validation : noReply('invalid_response', validation.issues);
  }
}
