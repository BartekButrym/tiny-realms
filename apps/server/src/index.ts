import { buildApp } from './app';
import { loadEnvFile, parseEnv } from './config/env';

loadEnvFile();
const env = parseEnv(process.env);

const app = buildApp({ logger: { level: env.LOG_LEVEL } });

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  app.log.info({ signal }, 'Shutting down');
  await app.close();
  process.exit(0);
}

process.once('SIGINT', (signal) => void shutdown(signal));
process.once('SIGTERM', (signal) => void shutdown(signal));

try {
  await app.listen({ host: env.HOST, port: env.PORT });
} catch (error: unknown) {
  app.log.error(error);
  process.exit(1);
}
