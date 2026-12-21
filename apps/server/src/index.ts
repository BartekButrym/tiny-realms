import { buildApp } from './app';
import { loadEnvFile, parseEnv } from './config/env';
import { GameMasterService } from './game-master/service';
import { createGameMasterProvider } from './providers';

loadEnvFile();
const env = parseEnv(process.env);

const provider = createGameMasterProvider({
  provider: env.GAME_MASTER_PROVIDER,
  model: env.GAME_MASTER_MODEL,
  timeoutMs: env.GAME_MASTER_TIMEOUT_MS,
  baseUrl: env.GAME_MASTER_BASE_URL,
  apiKey: env.GAME_MASTER_API_KEY,
});
const gameMaster = new GameMasterService({ provider, timeoutMs: env.GAME_MASTER_TIMEOUT_MS });

const app = buildApp({ server: { logger: { level: env.LOG_LEVEL } }, gameMaster });

app.log.info(
  provider === null
    ? { gameMaster: 'static fallback only' }
    : { gameMaster: provider.name, model: env.GAME_MASTER_MODEL },
  'Game Master configured',
);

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
