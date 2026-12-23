import {
  GAME_MASTER_REMARK_ENDPOINT,
  GAME_MASTER_TURN_ENDPOINT,
  GameMasterRemarkRequestSchema,
  GameMasterTurnRequestSchema,
} from '@tiny-realms/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import type { GameMasterResult, GameMasterService } from '../game-master/service';

/** Requests are small (a state snapshot and a few lines); anything bigger is not a game turn. */
const BODY_LIMIT_BYTES = 16 * 1024;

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
 * POST /api/game-master/turn (one turn of a conversation) and POST /api/game-master/remark (one line of
 * Mira on the way). An invalid request gets 400. Any AI problem still gets 200 with
 * `source: "fallback"`, so the browser shows its static words; the reason is logged, not sent.
 */
export const gameMasterRoutes: FastifyPluginAsync<GameMasterRoutesOptions> = async (
  app,
  { service },
) => {
  function route<Request, Response>(
    endpoint: string,
    schema: z.ZodType<Request>,
    respond: (request: Request) => Promise<GameMasterResult<Response>>,
    subject: (request: Request) => object,
  ) {
    const path = endpoint.replace(/^\/api/, '');
    app.post(path, { bodyLimit: BODY_LIMIT_BYTES }, async (request, reply) => {
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply
          .code(400)
          .send({ error: 'invalid_request', message: z.prettifyError(parsed.error) });
      }
      const { response, fallback } = await respond(parsed.data);
      if (fallback !== null) {
        const { reason, detail } = fallback;
        const level = reason === 'ai_disabled' ? 'debug' : 'warn';
        request.log[level](
          { reason, detail: loggableDetail(detail), ...subject(parsed.data) },
          'Game Master fallback',
        );
      }
      return response;
    });
  }

  route(
    GAME_MASTER_TURN_ENDPOINT,
    GameMasterTurnRequestSchema,
    (request) => service.respond(request),
    ({ npcId }) => ({ npcId }),
  );
  route(
    GAME_MASTER_REMARK_ENDPOINT,
    GameMasterRemarkRequestSchema,
    (request) => service.remark(request),
    ({ about }) => ({ remark: about.type }),
  );
};
