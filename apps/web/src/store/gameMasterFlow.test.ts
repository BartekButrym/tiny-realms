import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createActorMovement, rngForRolls, questStatus } from '@tiny-realms/engine';
import type {
  GameMasterAiResponse,
  GameMasterResponse,
  GameMasterTurnRequest,
} from '@tiny-realms/shared';
import type { GameMasterClient } from '../api/gameMaster';
import type { Conversation } from '../game/dialogue/conversation';
import { conversationFor } from '../game/dialogue/conversations';
import { miraJoinsConversation, miraLeavesConversation } from '../game/dialogue/mira';
import { VILLAGERS, getInteractable, type InteractableId } from '../game/interactables';
import { GAME_MASTER_CLIENT_TIMEOUT_MS, GAME_MASTER_WAITING_TEXT, useGameStore } from './gameStore';
import { withMiraFollowing, withMiraRescued } from '../test/companion';
import { withAmuletQuest } from '../test/quests';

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

const PERSUADE = {
  type: 'attempt_approach',
  questId: 'lost_amulet',
  approachId: 'persuade_goblin',
} as const;
const ACCEPT = { type: 'accept_quest', questId: 'lost_amulet' } as const;

function aiAnswer(patch: Partial<GameMasterAiResponse> = {}): GameMasterResponse {
  return {
    source: 'ai',
    speaker: 'ranger',
    narration: 'Ah, a traveller! The forest has whispered about you since morning.',
    emotion: 'friendly',
    options: [
      { id: 'help', label: 'How can I help?', action: { type: 'continue_dialogue' } },
      { id: 'yes', label: 'I will find your amulet.', action: ACCEPT },
      { id: 'bye', label: 'Farewell.', action: { type: 'end_dialogue' } },
    ],
    proposedCheck: null,
    ...patch,
  };
}

function talkTo(id: InteractableId) {
  const object = getInteractable(id);
  useGameStore.setState({
    player: createActorMovement({
      x: object.position.x,
      z: object.position.z - object.interactionRange + 0.3,
    }),
  });
  game().interact();
}

const text = () => game().dialogue?.lines.map((line) => line.text) ?? [];
const texts = ({ lines }: Conversation) => lines.map((line) => line.text);
const labels = () => game().dialogue?.choices.map((choice) => choice.label) ?? [];
/** Past the lines, to the replies. */
const readOn = () => {
  for (let i = 0; i < 9; i += 1) game().advanceDialogue();
};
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
      context: {
        quests: [{ questId: 'lost_amulet', status: 'available' }],
        availableActions: [{ action: ACCEPT }],
      },
      recentLines: [],
    });
  });

  it('shows what the AI says and its options', async () => {
    talkTo('ranger');
    await gm.calls[0]?.answer(aiAnswer());
    expect(game().dialogue?.waiting).toBeUndefined();
    expect(game().dialogue?.lines).toEqual([
      {
        speaker: 'ranger',
        text: 'Ah, a traveller! The forest has whispered about you since morning.',
        ai: true,
      },
    ]);
    expect(labels()).toEqual(['How can I help?', 'I will find your amulet.', 'Farewell.']);
  });

  it('lets the engine apply an action the AI offered', async () => {
    talkTo('ranger');
    await gm.calls[0]?.answer(aiAnswer());
    pick('I will find');
    expect(questStatus(game().rules, 'lost_amulet')).toBe('active');
    // The outcome is read out while the Game Master answers the reply.
    expect(text()).toEqual([
      `Quest "The Lost Amulet": Find the ranger's amulet in the old ruins.`,
      GAME_MASTER_WAITING_TEXT,
    ]);
    expect(gm.calls[1]?.request.trigger).toEqual({
      type: 'action_result',
      action: ACCEPT,
      playerMessage: 'I will find your amulet.',
    });
    expect(gm.calls[1]?.request.recentLines).toEqual([
      {
        speaker: 'ranger',
        text: 'Ah, a traveller! The forest has whispered about you since morning.',
      },
      { speaker: 'player', text: 'I will find your amulet.' },
      {
        speaker: 'narrator',
        text: `Quest "The Lost Amulet": Find the ranger's amulet in the old ruins.`,
      },
    ]);
  });

  it('carries on the talk with what the hero said', async () => {
    talkTo('ranger');
    await gm.calls[0]?.answer(aiAnswer());
    pick('How can');
    expect(questStatus(game().rules, 'lost_amulet')).toBe('available');
    expect(gm.calls[1]?.request.trigger).toEqual({
      type: 'talk',
      playerMessage: 'How can I help?',
    });
  });

  it('passes the rolled check to the Game Master for the consequences', async () => {
    useGameStore.setState({
      rules: withAmuletQuest(game().rules, { status: 'active' }),
    });
    talkTo('goblin');
    await gm.calls[0]?.answer(
      aiAnswer({
        speaker: 'goblin',
        narration: 'Mine! All mine!',
        options: [
          { id: 'talk', label: 'Let us talk.', action: PERSUADE },
          { id: 'bye', label: 'I am going.', action: { type: 'end_dialogue' } },
        ],
      }),
    );
    expect(labels()[0]).toBe('Let us talk. (Charisma, DC 12)');
    useGameStore.setState({ rng: rngForRolls([{ sides: 20, value: 15 }]) });
    pick('Let us talk');
    expect(questStatus(game().rules, 'lost_amulet')).toBe('ready_to_turn_in');
    expect(gm.calls[1]?.request.trigger).toEqual({
      type: 'check_result',
      check: {
        questId: 'lost_amulet',
        approachId: 'persuade_goblin',
        ability: 'charisma',
        natural: 15,
        modifierTotal: 1,
        total: 16,
        difficultyClass: 12,
        outcome: 'success',
      },
    });
  });

  it('shows the static conversation when the server has no AI turn', async () => {
    talkTo('ranger');
    await gm.calls[0]?.answer({ source: 'fallback' });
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

  it.each(VILLAGERS)('voices $name, with the static lines in reserve', async ({ id }) => {
    talkTo(id);
    expect(game().dialogue?.waiting).toBe(true);
    expect(gm.calls[0]?.request.npcId).toBe(id);
    await gm.calls[0]?.answer(aiAnswer({ speaker: id, narration: 'Good day.', options: [] }));
    expect(game().dialogue?.lines).toEqual([{ speaker: id, text: 'Good day.', ai: true }]);
    game().closeDialogue();

    talkTo(id);
    await gm.calls[1]?.fail();
    expect(game().dialogue?.lines).toEqual(conversationFor(id, game().rules).lines);
  });

  describe('with Mira', () => {
    const RECRUIT = { type: 'recruit_companion' } as const;
    const DISMISS = { type: 'dismiss_companion' } as const;
    it('voices her on the way, on T', async () => {
      useGameStore.setState({ rules: withMiraFollowing() });
      game().talkToCompanion();
      const { npcId, context } = gm.calls[0]!.request;
      expect(npcId).toBe('mira');
      expect(context.companion).toBe('following');
      expect(context.availableActions).toContainEqual({ action: DISMISS });
      await gm.calls[0]?.answer(aiAnswer({ speaker: 'mira', narration: 'Yes?' }));
      expect(text()).toEqual(['Yes?']);
    });

    it('keeps her words on joining and leaving when the AI has none', async () => {
      useGameStore.setState({ rules: withMiraRescued() });
      talkTo('mira');
      await gm.calls[0]?.fail();
      readOn();
      pick('Come with me');
      expect(game().rules.companion.status).toBe('following');
      expect(gm.calls[1]?.request.trigger).toMatchObject({
        type: 'action_result',
        action: RECRUIT,
      });
      await gm.calls[1]?.fail();
      expect(text()).toEqual(expect.arrayContaining(texts(miraJoinsConversation())));
      game().closeDialogue();

      game().talkToCompanion();
      await gm.calls[2]?.fail();
      readOn();
      pick('Wait for me');
      await gm.calls[3]?.fail();
      expect(text()).toEqual(expect.arrayContaining(texts(miraLeavesConversation())));
      expect(labels()).toEqual(['See you there.']);
    });
  });

  it('stays static when the contract does not fit', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rules } = game();
    useGameStore.setState({ rules: { ...rules, player: { ...rules.player, coins: -1 } } });
    talkTo('ranger');
    expect(gm.calls).toHaveLength(0);
    expect(log).toHaveBeenCalledOnce();
    expect(game().dialogue?.lines).toEqual(conversationFor('ranger', game().rules).lines);
    log.mockRestore();
  });

  it('keeps the Game Master after a restart', () => {
    game().restart();
    expect(game().gameMaster).toBe(gm.client);
  });
});
