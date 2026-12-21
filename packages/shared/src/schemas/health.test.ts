import { describe, expect, it } from 'vitest';
import { HealthResponseSchema } from './health';

describe('HealthResponseSchema', () => {
  it('accepts a valid health response', () => {
    const result = HealthResponseSchema.safeParse({
      status: 'ok',
      service: 'tiny-realms-server',
      timestamp: '2026-12-15T12:00:00.000Z',
    });

    expect(result.success).toBe(true);
  });

  it('rejects an unknown status', () => {
    const result = HealthResponseSchema.safeParse({
      status: 'degraded',
      service: 'tiny-realms-server',
      timestamp: '2026-12-15T12:00:00.000Z',
    });

    expect(result.success).toBe(false);
  });

  it('rejects a malformed timestamp', () => {
    const result = HealthResponseSchema.safeParse({
      status: 'ok',
      service: 'tiny-realms-server',
      timestamp: 'yesterday',
    });

    expect(result.success).toBe(false);
  });
});
