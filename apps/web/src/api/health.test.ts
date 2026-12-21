import { describe, expect, it, vi } from 'vitest';
import { fetchHealth } from './health';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('fetchHealth', () => {
  it('returns the validated payload', async () => {
    const payload = {
      status: 'ok',
      service: 'tiny-realms-server',
      timestamp: '2026-12-15T12:00:00.000Z',
    };
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(payload));

    await expect(fetchHealth(fetchFn)).resolves.toEqual(payload);
    expect(fetchFn).toHaveBeenCalledWith('/api/health');
  });

  it('throws on a non-2xx response', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({}, 503));

    await expect(fetchHealth(fetchFn)).rejects.toThrow(/HTTP 503/);
  });

  it('throws when the payload does not match the schema', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ status: 'ok' }));

    await expect(fetchHealth(fetchFn)).rejects.toThrow();
  });
});
