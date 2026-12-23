import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { GameMasterService } from './game-master/service';
import { gameMasterRoutes } from './routes/gameMaster';
import { healthRoutes } from './routes/health';

export type AppOptions = {
  readonly server?: FastifyServerOptions;
  /** Defaults to a Game Master without a model, which leaves every conversation to the browser. */
  readonly gameMaster?: GameMasterService;
};

/** Creates the Fastify application without starting it, so tests can use `app.inject()`. */
export function buildApp(options: AppOptions = {}): FastifyInstance {
  const app = Fastify(options.server);
  const gameMaster = options.gameMaster ?? new GameMasterService({ provider: null });

  app.register(healthRoutes, { prefix: '/api' });
  app.register(gameMasterRoutes, { prefix: '/api', service: gameMaster });

  return app;
}
