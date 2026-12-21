import {
  GAME_MASTER_TURN_ENDPOINT,
  GameMasterResponseSchema,
  type GameMasterResponse,
  type GameMasterTurnRequest,
} from '@tiny-realms/shared';

/**
 * Asks the backend for one Game Master turn. The answer is external data, so it is validated
 * with the shared schema. Throws on network, HTTP, abort or schema errors: the caller then
 * falls back to the static conversation.
 */
export type GameMasterClient = (
  request: GameMasterTurnRequest,
  signal: AbortSignal,
) => Promise<GameMasterResponse>;

export function createGameMasterClient(fetchFn: typeof fetch = fetch): GameMasterClient {
  return async (request, signal) => {
    const response = await fetchFn(GAME_MASTER_TURN_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
      signal,
    });
    if (!response.ok) {
      throw new Error(`Game Master turn failed with HTTP ${response.status}`);
    }
    return GameMasterResponseSchema.parse(await response.json());
  };
}
