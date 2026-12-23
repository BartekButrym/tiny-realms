import { describe, expect, it, vi } from 'vitest';
import { createInitialGameState } from '@tiny-realms/engine';
import { GAME_MASTER_TURN_ENDPOINT, type GameMasterResponse } from '@tiny-realms/shared';
import { gameMasterRequest } from '../game/gameMaster/request';
import { createGameMasterClient } from './gameMaster';

const request = gameMasterRequest('ranger', createInitialGameState(), { type: 'talk' }, [], []);
const answer: GameMasterResponse = {
  source: 'ai',
  speaker: 'ranger',
  narration: 'Greetings, traveller.',
  emotion: 'friendly',
  options: [{ id: 'bye', label: 'Farewell.', action: { type: 'end_dialogue' } }],
  proposedCheck: null,
};

const reply = (body: unknown, status = 200) =>
  vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe('createGameMasterClient', () => {
  it('posts the request and returns the validated answer', async () => {
    const fetchFn = reply(answer);
    const signal = new AbortController().signal;
    await expect(createGameMasterClient(fetchFn)(request, signal)).resolves.toEqual(answer);
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(url).toBe(GAME_MASTER_TURN_ENDPOINT);
    expect(init?.method).toBe('POST');
    expect(init?.signal).toBe(signal);
    expect(JSON.parse(String(init?.body))).toEqual(request);
  });

  it('passes on that there is no AI turn', async () => {
    const client = createGameMasterClient(reply({ source: 'fallback' }));
    const { signal } = new AbortController();
    await expect(client(request, signal)).resolves.toEqual({ source: 'fallback' });
  });

  it('rejects an HTTP error', async () => {
    const client = createGameMasterClient(reply({ error: 'invalid_request' }, 400));
    await expect(client(request, new AbortController().signal)).rejects.toThrow('HTTP 400');
  });

  it('rejects an answer that breaks the contract', async () => {
    const client = createGameMasterClient(reply({ ...answer, options: [] }));
    await expect(client(request, new AbortController().signal)).rejects.toThrow();
  });
});
