import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createActorMovement, rngForRolls } from '@tiny-realms/engine';
import type { GameMasterResponse, GameMasterTurnRequest } from '@tiny-realms/shared';
import type { GameMasterClient } from '../api/gameMaster';
import { conversationFor } from '../game/dialogue/conversations';
import { getInteractable, type InteractableId } from '../game/interactables';
import { GAME_MASTER_CLIENT_TIMEOUT_MS, GAME_MASTER_WAITING_TEXT, useGameStore } from './gameStore';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();

type Call = {
  readonly request: GameMasterTurnRequest;
  readonly signal: AbortSignal;
  readonly answer: (response: GameMasterResponse) => Promise<void>;
  readonly fail: () => Promise<void>;
};

/** A Game Master the test answers by hand. */
function fakeGameMaster() {
  const calls: Call[] = [];
  const client: GameMasterClient = (request, signal) =>
    new Promise((resolve, reject) => {
      calls.push({
        request,
        signal,
        answer: async (response) => {
          resolve(response);
          await Promise.resolve();
        },
        fail: async () => {
          reject(new Error('offline'));
          await Promise.resolve();
        },
      });
    });
  return { client, calls };
}

function aiAnswer(patch: Partial<GameMasterResponse> = {}): GameMasterResponse {
  return {
    source: 'ai',
    speaker: 'ranger',
    narration: 'Ach, wędrowiec! Las szepcze o tobie od rana.',
    emotion: 'friendly',
    options: [
      { id: 'help', label: 'W czym mogę pomóc?', action: 'continue_dialogue' },
      { id: 'yes', label: 'Odnajdę twój amulet.', action: 'accept_quest' },
      { id: 'bye', label: 'Bywaj.', action: 'end_dialogue' },
    ],
    proposedCheck: null,
    ...patch,
  };
}

function talkTo(id: InteractableId) {
  const object = getInteractable(id);
  useGameStore.setState({
    player: createActorMovement({
      x: object.position.x + object.interactionRange - 0.3,
      z: object.position.z,
    }),
  });
  game().interact();
}

const text = () => game().dialogue?.lines.map((line) => line.text) ?? [];
const labels = () => game().dialogue?.choices.map((choice) => choice.label) ?? [];
const pick = (prefix: string) =>
  game().chooseOption(labels().findIndex((label) => label.startsWith(prefix)));

describe('conversations with the AI Game Master', () => {
  let gm: ReturnType<typeof fakeGameMaster>;

  beforeEach(() => {
    gm = fakeGameMaster();
    useGameStore.setState({ ...initialState, gameMaster: gm.client }, true);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks the Game Master and waits with a placeholder line', () => {
    talkTo('ranger');
    expect(game().dialogue?.waiting).toBe(true);
    expect(text()).toEqual([GAME_MASTER_WAITING_TEXT]);
    expect(gm.calls).toHaveLength(1);
    expect(gm.calls[0]?.request).toMatchObject({
      npcId: 'ranger',
      trigger: { type: 'talk' },
      context: { quest: { status: 'not_started' }, availableActions: [{ action: 'accept_quest' }] },
      recentLines: [],
    });
  });

  it('shows what the AI says and its options', async () => {
    talkTo('ranger');
    await gm.calls[0]?.answer(aiAnswer());
    expect(game().dialogue?.waiting).toBeUndefined();
    expect(game().dialogue?.lines).toEqual([
      { speaker: 'ranger', text: 'Ach, wędrowiec! Las szepcze o tobie od rana.', ai: true },
    ]);
    expect(labels()).toEqual(['W czym mogę pomóc?', 'Odnajdę twój amulet.', 'Bywaj.']);
  });

  it('lets the engine apply an action the AI offered', async () => {
    talkTo('ranger');
    await gm.calls[0]?.answer(aiAnswer());
    pick('Odnajdę');
    expect(game().rules.quest.status).toBe('active');
    // The outcome is read out while the Game Master answers the reply.
    expect(text()).toEqual([
      'Quest „Zaginiony amulet”: Odnajdź amulet leśniczego w starych ruinach.',
      GAME_MASTER_WAITING_TEXT,
    ]);
    expect(gm.calls[1]?.request.trigger).toEqual({
      type: 'talk',
      playerMessage: 'Odnajdę twój amulet.',
    });
    expect(gm.calls[1]?.request.recentLines).toEqual([
      { speaker: 'ranger', text: 'Ach, wędrowiec! Las szepcze o tobie od rana.' },
      { speaker: 'player', text: 'Odnajdę twój amulet.' },
      {
        speaker: 'narrator',
        text: 'Quest „Zaginiony amulet”: Odnajdź amulet leśniczego w starych ruinach.',
      },
    ]);
  });

  it('carries on the talk with what the hero said', async () => {
    talkTo('ranger');
    await gm.calls[0]?.answer(aiAnswer());
    pick('W czym');
    expect(game().rules.quest.status).toBe('not_started');
    expect(gm.calls[1]?.request.trigger).toEqual({
      type: 'talk',
      playerMessage: 'W czym mogę pomóc?',
    });
  });

  it('passes the rolled check to the Game Master for the consequences', async () => {
    useGameStore.setState({
      rules: { ...game().rules, quest: { ...game().rules.quest, status: 'active' } },
    });
    talkTo('goblin');
    await gm.calls[0]?.answer(
      aiAnswer({
        speaker: 'goblin',
        narration: 'Moje! Wszystko moje!',
        options: [
          { id: 'talk', label: 'Pogadajmy.', action: 'persuade_goblin' },
          { id: 'bye', label: 'Idę.', action: 'end_dialogue' },
        ],
      }),
    );
    expect(labels()[0]).toBe('Pogadajmy. (Charyzma, ST 12)');
    useGameStore.setState({ rng: rngForRolls([{ sides: 20, value: 15 }]) });
    pick('Pogadajmy');
    expect(game().rules.quest.status).toBe('amulet_found');
    expect(gm.calls[1]?.request.trigger).toEqual({
      type: 'check_result',
      check: {
        action: 'persuade_goblin',
        ability: 'charisma',
        natural: 15,
        modifierTotal: 1,
        total: 16,
        difficultyClass: 12,
        outcome: 'success',
      },
    });
  });

  it('falls back to the static conversation when the server used its fallback', async () => {
    talkTo('ranger');
    await gm.calls[0]?.answer(aiAnswer({ source: 'fallback' }));
    const fallback = conversationFor('ranger', game().rules);
    expect(game().dialogue?.lines).toEqual(fallback.lines);
    expect(game().dialogue?.choices).toEqual(fallback.choices);
  });

  it('falls back to the static conversation when the request fails', async () => {
    talkTo('ranger');
    await gm.calls[0]?.fail();
    expect(game().dialogue?.lines).toEqual(conversationFor('ranger', game().rules).lines);
  });

  it('gives up after the timeout', () => {
    vi.useFakeTimers();
    talkTo('ranger');
    vi.advanceTimersByTime(GAME_MASTER_CLIENT_TIMEOUT_MS);
    expect(gm.calls[0]?.signal.aborted).toBe(true);
  });

  it('skips the wait on E and ignores the late answer', async () => {
    talkTo('ranger');
    game().interact();
    expect(gm.calls[0]?.signal.aborted).toBe(true);
    const fallback = conversationFor('ranger', game().rules);
    expect(game().dialogue?.lines).toEqual(fallback.lines);
    await gm.calls[0]?.answer(aiAnswer());
    expect(game().dialogue?.lines).toEqual(fallback.lines);
  });

  it('cancels the request when the dialogue is closed', async () => {
    talkTo('ranger');
    game().closeDialogue();
    expect(gm.calls[0]?.signal.aborted).toBe(true);
    await gm.calls[0]?.answer(aiAnswer());
    expect(game().dialogue).toBeNull();
  });

  it('keeps the chest static', () => {
    talkTo('camp_chest');
    expect(gm.calls).toHaveLength(0);
    expect(game().dialogue?.lines).toEqual(conversationFor('camp_chest', game().rules).lines);
  });

  it('keeps the Game Master after a restart', () => {
    game().restart();
    expect(game().gameMaster).toBe(gm.client);
  });
});
