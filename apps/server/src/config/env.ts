import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { DEFAULT_GAME_MASTER_TIMEOUT_MS } from '../game-master/service';
import { DEFAULT_ANTHROPIC_MODEL } from '../providers/anthropic';

/** An unset variable, or one left empty in `.env` (`KEY=`), means "not configured". */
const unsetIfEmpty = (value: unknown) => (value === '' ? undefined : value);
const optionalText = z.preprocess(unsetIfEmpty, z.string().trim().min(1).optional());

const EnvSchema = z
  .object({
    HOST: z.string().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    /**
     * `none`: static dialogues only (no model calls, no cost). `anthropic`: Claude API.
     * `openai-compatible`: any Chat Completions API (Groq, Gemini, OpenRouter, Ollama…).
     */
    GAME_MASTER_PROVIDER: z.enum(['none', 'anthropic', 'openai-compatible']).default('none'),
    /** Defaults to Claude for `anthropic`; required for `openai-compatible`. */
    GAME_MASTER_MODEL: optionalText,
    /** `openai-compatible` only: the API root, e.g. `https://api.groq.com/openai/v1`. */
    GAME_MASTER_BASE_URL: z.preprocess(unsetIfEmpty, z.url().optional()),
    /** `openai-compatible` only: the vendor's API key (backend only, never sent to the browser). */
    GAME_MASTER_API_KEY: optionalText,
    /** After this long the player gets the static fallback instead of waiting. */
    GAME_MASTER_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1_000)
      .max(60_000)
      .default(DEFAULT_GAME_MASTER_TIMEOUT_MS),
  })
  .superRefine((env, ctx) => {
    if (env.GAME_MASTER_PROVIDER !== 'openai-compatible') return;
    if (!env.GAME_MASTER_BASE_URL) {
      ctx.addIssue({
        code: 'custom',
        path: ['GAME_MASTER_BASE_URL'],
        message: 'Required for GAME_MASTER_PROVIDER=openai-compatible',
      });
    }
    if (!env.GAME_MASTER_MODEL) {
      ctx.addIssue({
        code: 'custom',
        path: ['GAME_MASTER_MODEL'],
        message: 'Required for GAME_MASTER_PROVIDER=openai-compatible',
      });
    }
  })
  .transform((env) => ({
    ...env,
    GAME_MASTER_MODEL: env.GAME_MASTER_MODEL ?? DEFAULT_ANTHROPIC_MODEL,
  }));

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
