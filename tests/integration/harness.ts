import { expect, vi } from 'vitest';
import { createActorMovement, rngForRolls, type ScriptedRoll } from '@tiny-realms/engine';
import {
  GAME_MASTER_REMARK_ENDPOINT,
  GameMasterRemarkRequestSchema,
  GameMasterTurnRequestSchema,
  type GameMasterRemarkRequest,
  type GameMasterTurnRequest,
} from '@tiny-realms/shared';
import { buildApp } from '../../apps/server/src/app';
import type { AiTurn } from '../../apps/server/src/game-master/aiTurn';
import type { GameMasterProvider } from '../../apps/server/src/game-master/provider';
import { GameMasterService } from '../../apps/server/src/game-master/service';
import { createGameMasterClient } from '../../apps/web/src/api/gameMaster';
import { combatChoices } from '../../apps/web/src/game/combat/combatView';
import { isAwaitingChoice } from '../../apps/web/src/game/dialogue/dialogue';
import { getInteractable, type InteractableId } from '../../apps/web/src/game/interactables';
import { journal, type JournalEntry } from '../../apps/web/src/game/quests/questView';
import { fromSavedGame, toSavedGame } from '../../apps/web/src/game/save/saveGame';
import { activeInteractables } from '../../apps/web/src/game/world/worldMap';
import { isCombatShown, useGameStore } from '../../apps/web/src/store/gameStore';

/**
 * End-to-end harness for GDD 14: the real game store talks through the real web client to
 * the real Fastify app and `GameMasterService`. Only the language model is scripted. No
 * network: the client's `fetch` goes through `app.inject`.
 */

/** A model that answers by itself, from what it was sent. */
export type LiveModel = GameMasterProvider['complete'];

/** What the scripted model does on one call: answer, throw, or reply with garbage. */
export type ModelStep = AiTurn | Error | { readonly garbage: unknown };

export type Backend = {
  /** Every turn request the game sent, parsed as the server parses it. */
  readonly requests: GameMasterTurnRequest[];
  /** The same for the remarks of Mira on the way. */
  readonly remarks: GameMasterRemarkRequest[];
  /** How many times the server called the model. */
  readonly modelCalls: () => number;
};

export const d20 = (value: number): ScriptedRoll => ({ sides: 20, value });
export const d6 = (value: number): ScriptedRoll => ({ sides: 6, value });

function scriptedModel(
  steps: readonly ModelStep[] | LiveModel,
): GameMasterProvider & { calls: number } {
  const queue = typeof steps === 'function' ? [] : [...steps];
  return {
    name: 'scripted',
    calls: 0,
    async complete(request, options) {
      this.calls += 1;
      if (typeof steps === 'function') return steps(request, options);
      const step = queue.shift();
      if (!step) throw new Error('The scripted model has no more answers');
      if (step instanceof Error) throw step;
      if ('garbage' in step) return step.garbage;
      return step;
    },
  };
}

/**
 * Starts a fresh adventure (past the title screen) wired to a backend whose model plays
 * `steps` in order, or answers by itself; `model: null` runs the server without AI, as by default.
 */
export function startAdventure(
  model: readonly ModelStep[] | LiveModel | null,
  timeoutMs = 2_000,
): Backend {
  const provider = model ? scriptedModel(model) : null;
  const app = buildApp({ gameMaster: new GameMasterService({ provider, timeoutMs }) });
  const requests: GameMasterTurnRequest[] = [];
  const remarks: GameMasterRemarkRequest[] = [];

  const fetchViaServer: typeof fetch = async (input, init) => {
    const body = typeof init?.body === 'string' ? init.body : '';
    if (input === GAME_MASTER_REMARK_ENDPOINT) {
      remarks.push(GameMasterRemarkRequestSchema.parse(JSON.parse(body)));
    } else requests.push(GameMasterTurnRequestSchema.parse(JSON.parse(body)));
    const reply = await app.inject({
      method: 'POST',
      url: String(input),
      headers: { 'content-type': 'application/json' },
      payload: body,
    });
    return new Response(reply.body, { status: reply.statusCode });
  };

  useGameStore.getState().restart();
  useGameStore.setState({ gameMaster: createGameMasterClient(fetchViaServer) });
  return { requests, remarks, modelCalls: () => provider?.calls ?? 0 };
}

export const game = () => useGameStore.getState();

/** Waits for the Game Master's turn to land (or fall back) in the open dialogue. */
export async function settled(): Promise<void> {
  await vi.waitFor(() => expect(game().dialogue?.waiting).not.toBe(true), { interval: 1 });
}

/** Past the dice panel and through the lines, to the replies, the combat panel or the end. */
export async function readOn(): Promise<void> {
  for (let i = 0; i < 20; i += 1) {
    await settled();
    game().skipRolls();
    const { dialogue } = game();
    if (!dialogue || isAwaitingChoice(dialogue) || isCombatShown(game())) return;
    game().advanceDialogue();
  }
}

/** Whether an object is in the world right now. */
export function isInWorld(id: InteractableId): boolean {
  return activeInteractables(game().rules).some((object) => object.id === id);
}

/** Walks up to an object (skipping the walk) and presses E: opens the conversation or takes it. */
export async function talkTo(id: InteractableId): Promise<void> {
  expect(isInWorld(id), `${id} is in the world`).toBe(true);
  game().closeDialogue();
  const object = getInteractable(id);
  useGameStore.setState({
    player: createActorMovement({
      x: object.position.x,
      z: object.position.z - object.interactionRange + 0.3,
    }),
  });
  game().interact();
  await readOn();
}

/** The options on screen: of the combat panel when it is up, otherwise of the dialogue. */
export function choiceLabels(): string[] {
  return (combatOptions() ?? game().dialogue?.choices ?? []).map((choice) => choice.label);
}

function combatOptions() {
  const state = game();
  return isCombatShown(state) ? combatChoices(state.rules, state.combatResult) : null;
}

/** Picks the option starting with `prefix`, with these dice, and reads on. */
export async function choose(prefix: string, rolls: readonly ScriptedRoll[] = []): Promise<void> {
  useGameStore.setState({ rng: rngForRolls(rolls) });
  await chooseWithLuck(prefix);
}

/** The same, but the dice fall as they do in the game. */
export async function chooseWithLuck(prefix: string): Promise<void> {
  const index = choiceLabels().findIndex((label) => label.startsWith(prefix));
  expect(
    index,
    `no option "${prefix}" in ${JSON.stringify(choiceLabels())}`,
  ).toBeGreaterThanOrEqual(0);
  const key = combatOptions()?.[index]?.key;
  if (key === undefined) game().chooseOption(index);
  else game().chooseInCombat(key);
  await readOn();
}

/** Closes the page and comes back: only the save is left, as text. */
export function reload(): void {
  game().closeDialogue();
  const { rules, player, dismissedEnding, discoveredRegions, trackedQuest, gameMaster } = game();
  const { regions } = game().commentary;
  const hero = { ...player.position, facing: player.facing };
  const save = toSavedGame(rules, hero, dismissedEnding, discoveredRegions, trackedQuest, regions);
  const savedGame = fromSavedGame(JSON.parse(JSON.stringify(save)));
  expect(savedGame).not.toBeNull();
  useGameStore.setState({
    ...useGameStore.getInitialState(),
    gameMaster,
    started: false,
    savedGame,
  });
  game().continueAdventure();
  expect(game().rules).toEqual(rules);
}

/** The page of the journal about a quest, with the section it is in. */
export function journalPage(id: string): (JournalEntry & { readonly section: string }) | null {
  for (const [section, entries] of Object.entries(journal(game().shownRules))) {
    const entry = entries.find((candidate) => candidate.id === id);
    if (entry) return { ...entry, section };
  }
  return null;
}

/** Every line of the open dialogue, as the player reads them. */
export function dialogueText(): string {
  return (
    game()
      .dialogue?.lines.map((line) => line.text)
      .join('\n') ?? ''
  );
}

/** An AI answer with the defaults filled in. */
export function aiTurn(turn: Partial<AiTurn> & Pick<AiTurn, 'narration'>): AiTurn {
  return {
    speaker: 'narrator',
    emotion: 'neutral',
    options: [],
    proposedCheck: null,
    ...turn,
  };
}

/** Frees Mira the shortest way, by the tree, and asks her to come along. */
export async function recruitMira(): Promise<void> {
  await talkTo('fallen_trunk');
  await choose('Heave the tree up', [d20(20)]);
  await talkTo('innkeeper');
  await choose('Mira is free');
  await talkTo('innkeeper');
  await choose('Mira is safe');
  await talkTo('mira');
  await choose('Come with me, Mira.');
  expect(game().rules.companion.status).toBe('following');
}
