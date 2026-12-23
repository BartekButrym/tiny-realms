import {
  GAME_MASTER_REMARK_ENDPOINT,
  GAME_MASTER_TURN_ENDPOINT,
  GameMasterRemarkResponseSchema,
  GameMasterResponseSchema,
  type GameMasterRemarkRequest,
  type GameMasterRemarkResponse,
  type GameMasterResponse,
  type GameMasterTurnRequest,
} from '@tiny-realms/shared';
import type { z } from 'zod';

/**
 * Asks the backend for the words of the Game Master. The answers are external data, so they are
 * validated with the shared schemas. Both throw on network, HTTP, abort or schema errors: the
 * caller then uses the static words.
 */
export type GameMasterClient = {
  /** One turn of a conversation. */
  readonly turn: (
    request: GameMasterTurnRequest,
    signal: AbortSignal,
  ) => Promise<GameMasterResponse>;
  /** One line of the companion on the way. */
  readonly remark: (
    request: GameMasterRemarkRequest,
    signal: AbortSignal,
  ) => Promise<GameMasterRemarkResponse>;
};

export function createGameMasterClient(fetchFn: typeof fetch = fetch): GameMasterClient {
  const ask =
    <Request, Response>(endpoint: string, schema: z.ZodType<Response>) =>
    async (request: Request, signal: AbortSignal): Promise<Response> => {
      const response = await fetchFn(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(request),
        signal,
      });
      if (!response.ok) throw new Error(`The Game Master failed with HTTP ${response.status}`);
      return schema.parse(await response.json());
    };
  return {
    turn: ask(GAME_MASTER_TURN_ENDPOINT, GameMasterResponseSchema),
    remark: ask(GAME_MASTER_REMARK_ENDPOINT, GameMasterRemarkResponseSchema),
  };
}
