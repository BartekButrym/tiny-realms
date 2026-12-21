import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { DEFAULT_GAME_MASTER_TIMEOUT_MS } from '../game-master/service';
import { DEFAULT_ANTHROPIC_MODEL } from '../providers/anthropic';

const EnvSchema = z.object({
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  /** `none`: static dialogues only (no model calls, no cost). `anthropic`: Claude API. */
  GAME_MASTER_PROVIDER: z.enum(['none', 'anthropic']).default('none'),
  GAME_MASTER_MODEL: z.string().min(1).default(DEFAULT_ANTHROPIC_MODEL),
  /** After this long the player gets the static fallback instead of waiting. */
  GAME_MASTER_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1_000)
    .max(60_000)
    .default(DEFAULT_GAME_MASTER_TIMEOUT_MS),
});

export type Env = z.infer<typeof EnvSchema>;

const ROOT_ENV_FILE = fileURLToPath(new URL('../../../../.env', import.meta.url));

/** Loads the optional root `.env` file into `process.env` (existing variables win). */
export function loadEnvFile(path: string = ROOT_ENV_FILE): void {
  if (existsSync(path)) {
    process.loadEnvFile(path);
  }
}

/** Validates environment variables; throws a readable error when they are invalid. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = EnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
