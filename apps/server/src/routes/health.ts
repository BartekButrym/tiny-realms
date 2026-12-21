import type { HealthResponse } from '@tiny-realms/shared';
import type { FastifyPluginAsync } from 'fastify';

export const SERVICE_NAME = 'tiny-realms-server';

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/health', async (): Promise<HealthResponse> => {
    return {
      status: 'ok',
      service: SERVICE_NAME,
      timestamp: new Date().toISOString(),
    };
  });
};
