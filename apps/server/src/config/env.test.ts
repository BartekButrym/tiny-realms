import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

describe('parseEnv', () => {
  it('applies defaults when variables are missing', () => {
    expect(parseEnv({})).toEqual({
      HOST: '127.0.0.1',
      PORT: 3001,
      LOG_LEVEL: 'info',
      GAME_MASTER_PROVIDER: 'none',
      GAME_MASTER_MODEL: 'claude-opus-5-5',
      GAME_MASTER_TIMEOUT_MS: 12_000,
    });
  });

  it('configures the Game Master provider', () => {
    const env = parseEnv({ GAME_MASTER_PROVIDER: 'anthropic', GAME_MASTER_TIMEOUT_MS: '5000' });

    expect(env.GAME_MASTER_PROVIDER).toBe('anthropic');
    expect(env.GAME_MASTER_TIMEOUT_MS).toBe(5000);
  });

  it('rejects an unknown Game Master provider and a too short timeout', () => {
    expect(() => parseEnv({ GAME_MASTER_PROVIDER: 'oracle' })).toThrow(/GAME_MASTER_PROVIDER/);
    expect(() => parseEnv({ GAME_MASTER_TIMEOUT_MS: '10' })).toThrow(/GAME_MASTER_TIMEOUT_MS/);
  });

  it('coerces PORT to a number', () => {
    expect(parseEnv({ PORT: '4000' }).PORT).toBe(4000);
  });

  it('rejects an invalid port', () => {
    expect(() => parseEnv({ PORT: 'abc' })).toThrow(/Invalid environment configuration/);
  });

  it('rejects an unknown log level', () => {
    expect(() => parseEnv({ LOG_LEVEL: 'loud' })).toThrow(/LOG_LEVEL/);
  });
});
