import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLanguage } from '../i18n/language';
import { applyAction, createActorMovement, rngForRolls, questStatus } from '@tiny-realms/engine';
import type {
  GameMasterAiResponse,
  GameMasterRemarkRequest,
  GameMasterRemarkResponse,
  GameMasterResponse,
  GameMasterTurnRequest,
} from '@tiny-realms/shared';
import type { GameMasterClient } from '../api/gameMaster';
import type { Conversation } from '../game/dialogue/conversation';
import { conversationFor } from '../game/dialogue/conversations';
import { miraJoinsConversation, miraLeavesConversation } from '../game/dialogue/mira';
import { VILLAGERS, getInteractable, type InteractableId } from '../game/interactables';
import { AI_COMMENT_PAUSE_SECONDS, REMARK_CLIENT_TIMEOUT_MS } from '../game/gameMaster/remark';
import { COMMENT_PAUSE_SECONDS, createCommentary } from '../game/companion/commentary';
import { regionComment } from '../game/companion/comments';
import { getRegion, type RegionId } from '../game/world/regions';
import {
  GAME_MASTER_CLIENT_TIMEOUT_MS,
  GAME_MASTER_WAITING_TEXT,
  isBusy,
  useGameStore,
} from './gameStore';
import { withMiraFollowing, withMiraRescued } from '../test/companion';
import { withAmuletQuest } from '../test/quests';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();

type Asked<Request, Response> = {
  readonly request: Request;
  readonly signal: AbortSignal;
  readonly answer: (response: Response) => Promise<void>;
  readonly fail: () => Promise<void>;
};

function ask<Request, Response>(
  calls: Asked<Request, Response>[],
  request: Request,
  signal: AbortSignal,
): Promise<Response> {
  return new Promise((resolve, reject) => {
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
}

/** A Game Master the test answers by hand. */
function fakeGameMaster() {
  const calls: Asked<GameMasterTurnRequest, GameMasterResponse>[] = [];
  const remarks: Asked<GameMasterRemarkRequest, GameMasterRemarkResponse>[] = [];
  const client: GameMasterClient = {
    turn: (request, signal) => ask(calls, request, signal),
    remark: (request, signal) => ask(remarks, request, signal),
  };
  return { client, calls, remarks };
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
    useLanguage.setState({ language: 'en' });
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

  it('asks for the language the player reads', () => {
    talkTo('ranger');
    expect(gm.calls[0]?.request.language).toBe('en');
    game().closeDialogue();
    useLanguage.setState({ language: 'pl' });
    talkTo('ranger');
    expect(gm.calls[1]?.request.language).toBe('pl');
  });

  it('shows what the AI says and its options', async () => {
    talkTo('ranger');
    await gm.calls[0]?.answer(aiAnswer());
    expect(game().dialogue?.waiting).toBeUndefined();
    expect(game().dialogue?.lines).toEqual([
      {
        speaker: 'ranger',
        text: 'Ah, a traveller! The forest has whispered about you since morning.',
        byGameMaster: true,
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
    expect(game().dialogue?.lines).toEqual([
      { speaker: id, text: 'Good day.', byGameMaster: true },
    ]);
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

  describe('on the way with Mira', () => {
    const HEAL = [
      { sides: 20, value: 15 },
      { sides: 6, value: 3 },
    ] as const;
    const line = () => game().companionLine;
    const walkTo = (id: RegionId) => {
      const { x, z } = getRegion(id).center;
      useGameStore.setState({ player: createActorMovement({ x, z }) });
    };
    /** Everybody else stays away, so that only the time passes. */
    const walk = (seconds: number) => {
      useGameStore.setState({ graceUntil: Infinity });
      game().passTime(seconds);
    };
    const setOut = (hp = 22) => {
      const rules = withMiraFollowing();
      const player = { ...rules.player, hp: { ...rules.player.hp, current: hp } };
      const commentary = createCommentary(rules, []);
      useGameStore.setState({ rules: { ...rules, player }, commentary, companionLine: null });
    };

    beforeEach(() => vi.useFakeTimers());
    // Nothing she has not said yet goes over to the next test.
    afterEach(() => game().restart());

    it('says a comment in the words of the AI, and the game goes on meanwhile', async () => {
      setOut();
      walkTo('birchford');
      walk(0.1);
      expect(gm.remarks[0]?.request.about).toEqual({ type: 'region', regionId: 'birchford' });
      expect(line()).toBeNull();
      expect(isBusy(game())).toBe(false);
      await gm.remarks[0]?.answer({ source: 'ai', text: 'Home, sweet home!' });
      expect(line()).toMatchObject({ text: 'Home, sweet home!', byGameMaster: true });
    });

    it('says it in her own words when the AI is late, fails or has none', async () => {
      const own = regionComment('birchford');
      const cases = [
        () => vi.advanceTimersByTime(REMARK_CLIENT_TIMEOUT_MS),
        () => gm.remarks.at(-1)?.fail(),
        () => gm.remarks.at(-1)?.answer({ source: 'fallback' }),
      ];
      for (const end of cases) {
        useGameStore.setState({ aiCommentFrom: 0, worldClock: 0 });
        setOut();
        walkTo('birchford');
        walk(0.1);
        expect(line()).toBeNull();
        await end();
        expect(line()?.text).toBe(own);
        expect(line()?.byGameMaster).toBeUndefined();
        const said = line();
        await gm.remarks.at(-1)?.answer({ source: 'ai', text: 'Too late.' });
        expect(line()).toBe(said);
      }
    });

    it('asks the AI for a comment at most every two minutes', async () => {
      setOut();
      walkTo('birchford');
      walk(0.1);
      await gm.remarks[0]?.answer({ source: 'ai', text: 'Home!' });
      walkTo('mirror_lake');
      walk(AI_COMMENT_PAUSE_SECONDS - 1);
      expect(gm.remarks).toHaveLength(1);
      expect(line()?.text).toBe(regionComment('mirror_lake'));
      walkTo('gloomfen');
      walk(COMMENT_PAUSE_SECONDS);
      expect(gm.remarks).toHaveLength(2);
    });

    it('holds the words on her healing back until the dice have been seen', async () => {
      setOut(5);
      useGameStore.setState({ rng: rngForRolls(HEAL) });
      game().healByCompanion();
      expect(gm.remarks[0]?.request.about).toEqual({
        type: 'healing',
        outcome: 'success',
        attemptsLeft: 2,
      });
      await gm.remarks[0]?.answer({ source: 'ai', text: 'Good as new.' });
      expect(line()).toBeNull();
      game().skipRolls();
      expect(line()).toMatchObject({ text: 'Good as new.', byGameMaster: true });
    });

    it('does not wait for them for long', async () => {
      setOut(5);
      useGameStore.setState({ rng: rngForRolls(HEAL) });
      game().healByCompanion();
      game().skipRolls();
      expect(line()).toBeNull();
      vi.advanceTimersByTime(REMARK_CLIENT_TIMEOUT_MS);
      expect(gm.remarks[0]?.signal.aborted).toBe(true);
      expect(line()?.text).toBeTruthy();
      expect(line()?.byGameMaster).toBeUndefined();
    });

    it('leaves the healing of a fight to her static words', () => {
      setOut(5);
      const { rules } = game();
      const { state } = applyAction(
        rules,
        { type: 'start_combat', encounterId: 'goblin' },
        () => 0,
      );
      useGameStore.setState({ rules: state });
      game().healByCompanion();
      expect(gm.remarks).toHaveLength(0);
    });

    it('forgets the words when the adventure starts over', async () => {
      setOut();
      walkTo('birchford');
      walk(0.1);
      game().restart();
      expect(gm.remarks[0]?.signal.aborted).toBe(true);
      await gm.remarks[0]?.answer({ source: 'ai', text: 'Home!' });
      expect(line()).toBeNull();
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
