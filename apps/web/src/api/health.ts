import { HEALTH_ENDPOINT, HealthResponseSchema, type HealthResponse } from '@tiny-realms/shared';

/** Fetches and validates the backend health check. Throws on network, HTTP or schema errors. */
export async function fetchHealth(fetchFn: typeof fetch = fetch): Promise<HealthResponse> {
  const response = await fetchFn(HEALTH_ENDPOINT);
  if (!response.ok) {
    throw new Error(`Health check failed with HTTP ${response.status}`);
  }
  return HealthResponseSchema.parse(await response.json());
}
