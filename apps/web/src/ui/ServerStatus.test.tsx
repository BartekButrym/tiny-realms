import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../store/appStore';
import { ServerStatus } from './ServerStatus';

describe('ServerStatus', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    useAppStore.setState({ serverStatus: 'checking' });
  });

  it('shows "online" after a successful health check', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockResolvedValue(
        Response.json({
          status: 'ok',
          service: 'tiny-realms-server',
          timestamp: '2026-12-15T12:00:00.000Z',
        }),
      ),
    );
    render(<ServerStatus />);

    await act(() => useAppStore.getState().checkServerHealth());

    expect(screen.getByRole('status')).toHaveTextContent('Backend: online');
  });

  it('shows "offline" when the backend is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed')));
    render(<ServerStatus />);

    await act(() => useAppStore.getState().checkServerHealth());

    expect(screen.getByRole('status')).toHaveTextContent('Backend: offline');
  });
});
