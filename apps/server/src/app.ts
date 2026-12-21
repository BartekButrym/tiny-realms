import Fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { healthRoutes } from './routes/health';

/** Creates the Fastify application without starting it, so tests can use `app.inject()`. */
export function buildApp(options: FastifyServerOptions = {}): FastifyInstance {
  const app = Fastify(options);

  app.register(healthRoutes, { prefix: '/api' });

  return app;
}
