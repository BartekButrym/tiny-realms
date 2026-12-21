import {
  GAME_MASTER_TURN_ENDPOINT,
  GameMasterTurnRequestSchema,
  type GameMasterResponse,
} from '@tiny-realms/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import type { GameMasterService } from '../game-master/service';

/** Requests are small (a state snapshot and a few lines); anything bigger is not a game turn. */
const BODY_LIMIT_BYTES = 16 * 1024;

const ROUTE_PATH = GAME_MASTER_TURN_ENDPOINT.replace(/^\/api/, '');

/**
 * Errors log as `{}` (their fields are not enumerable), which hid every provider failure. Their
 * name, message and code are kept; providers keep API keys out of error messages.
 */
export function loggableDetail(detail: unknown): unknown {
  if (!(detail instanceof Error)) return detail;
  const code = 'code' in detail ? detail.code : undefined;
  return { name: detail.name, message: detail.message, ...(code === undefined ? {} : { code }) };
}

export type GameMasterRoutesOptions = { readonly service: GameMasterService };

/**
 * POST /api/game-master/turn: one Game Master turn. An invalid request gets 400. Any AI problem
 * still gets 200 with the static fallback (`source: "fallback"`), so the game never stalls;
 * the reason is logged, not sent to the browser.
 */
export const gameMasterRoutes: FastifyPluginAsync<GameMasterRoutesOptions> = async (
  app,
  { service },
) => {
  app.post(ROUTE_PATH, { bodyLimit: BODY_LIMIT_BYTES }, async (request, reply) => {
    const parsed = GameMasterTurnRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'invalid_request', message: z.prettifyError(parsed.error) });
    }

    const result = await service.respond(parsed.data);
    if (result.fallback !== null) {
      const { reason, detail } = result.fallback;
      const level = reason === 'ai_disabled' ? 'debug' : 'warn';
      request.log[level](
        { reason, detail: loggableDetail(detail), npcId: parsed.data.npcId },
        'Game Master fallback',
      );
    }
    const response: GameMasterResponse = result.response;
    return response;
  });
};
