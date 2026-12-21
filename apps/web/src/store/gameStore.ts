import { create } from 'zustand';
import {
  PLAYER_MOVEMENT,
  applyAction,
  createActorMovement,
  createInitialGameState,
  createSeededRng,
  facingFromDirection,
  findNearestInteractable,
  stepMovement,
  type ActionResult,
  type ActorMovement,
  type GameAction,
  type GameState,
  type ItemId,
  type Rng,
  type Vec2,
} from '@tiny-realms/engine';
import { conversationFor, isConversationLocked } from '../game/dialogue/conversations';
import {
  advanceDialogue,
  isAwaitingChoice,
  startDialogue,
  type DialogueLine,
  type DialogueState,
} from '../game/dialogue/dialogue';
import {
  PLAYER_SPAWN,
  PLAYER_SPAWN_FACING,
  activeInteractables,
  collisionMapFor,
} from '../game/forestMap';
import type { InteractableId } from '../game/interactables';
import { isRollEvent, rollsFromEvents, type RollDisplay } from '../game/dice/rollDisplay';
import { describeEvents } from '../game/text/describeEvent';

const STAND_STILL: Vec2 = { x: 0, z: 0 };

/** How many recent event messages the HUD keeps. */
export const EVENT_LOG_SIZE = 6;

export type LogEntry = { readonly id: number; readonly text: string };

/** A roll waiting to be shown by the dice panel; `id` keys its animation. */
export type PendingRoll = RollDisplay & { readonly id: number };

/** The die of the first pending roll is still tumbling, or already shows its face. */
export type RollPhase = 'rolling' | 'settled';

type GameStoreState = {
  /** The rules state. Only the engine (`applyAction`) produces new versions of it. */
  readonly rules: GameState;
  /** Randomness for the engine; replaced with a scripted one in tests. */
  readonly rng: Rng;
  readonly player: ActorMovement;
  /** The object E would interact with right now, or null when none is in range. */
  readonly nearbyInteractableId: InteractableId | null;
  /** The open conversation, or null. While it is open the hero does not move. */
  readonly dialogue: DialogueState<InteractableId> | null;
  /**
   * The rules state the HUD shows. It catches up with `rules` once the dice panel is done, so
   * HP and the event log do not give the result away while the die is still rolling.
   */
  readonly shownRules: GameState;
  /** The latest engine events as text, newest last (also held back during the rolls). */
  readonly eventLog: readonly LogEntry[];
  /** Event texts of the last action, added to the log when its rolls have been seen. */
  readonly heldLog: readonly string[];
  /**
   * Rolls of the last action still to be shown, first on screen. While any are pending the
   * hero does not move and no new reply can be picked: the result comes before what follows.
   */
  readonly pendingRolls: readonly PendingRoll[];
  readonly rollPhase: RollPhase;
  /** Advances the hero by one frame; the engine decides where it ends up. */
  readonly movePlayer: (direction: Vec2, deltaSeconds: number) => void;
  /** E: moves an open dialogue forward, otherwise interacts with the nearest object. */
  readonly interact: () => void;
  /** Shows the next dialogue line, or closes the dialogue after the last one. */
  readonly advanceDialogue: () => void;
  /** Picks the reply with this index on the last line of the dialogue. */
  readonly chooseOption: (index: number) => void;
  /** Ends the conversation, unless a fight or a defeat keeps it open. */
  readonly closeDialogue: () => void;
  /** Uses an item from the inventory (the health potion). */
  readonly applyItem: (itemId: ItemId) => void;
  /** Starts the adventure over: fresh rules state, hero back at the spawn point. */
  readonly restart: () => void;
  /** The die animation finished: show the face and the result. */
  readonly settleRoll: () => void;
  /** E/Space/click on the dice panel: reveal the result, or move on to the next roll. */
  readonly advanceRoll: () => void;
  /** Escape on the dice panel: skip the remaining rolls (they stay in the event log). */
  readonly skipRolls: () => void;
};

function nearestInteractableId(position: Vec2, rules: GameState): InteractableId | null {
  return findNearestInteractable(position, activeInteractables(rules))?.id ?? null;
}

/** A seed per page load; the engine itself never reads `Math.random`. */
function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

let nextLogId = 1;
let nextRollId = 1;

function logEntries(log: readonly LogEntry[], texts: readonly string[]): readonly LogEntry[] {
  if (texts.length === 0) return log;
  const added = texts.map((text) => ({ id: nextLogId++, text }));
  return [...log, ...added].slice(-EVENT_LOG_SIZE);
}

function initialState() {
  const rules = createInitialGameState();
  return {
    rules,
    rng: createSeededRng(randomSeed()),
    player: createActorMovement(PLAYER_SPAWN, PLAYER_SPAWN_FACING),
    nearbyInteractableId: nearestInteractableId(PLAYER_SPAWN, rules),
    dialogue: null,
    shownRules: rules,
    eventLog: [],
    heldLog: [],
    pendingRolls: [],
    rollPhase: 'rolling' as RollPhase,
  };
}

/**
 * Store adapter for game state. It keeps what the engine returns and never decides rules
 * itself: components dispatch intents (a direction and a frame time, "interact", "pick reply
 * 2") and the engine applies them. Conversations are built from the rules state, and their
 * replies name engine actions.
 *
 * The player changes every frame while walking, so render code reads it with
 * `useGameStore.getState()` inside `useFrame` instead of subscribing, to avoid a React
 * render per frame. Everything else changes rarely, so the HUD subscribes to it.
 */
export const useGameStore = create<GameStoreState>()((set, get) => {
  /** Applies one action through the engine and records its events in the log. */
  function dispatch(action: GameAction): ActionResult {
    const { rules, rng, eventLog } = get();
    const result = applyAction(rules, action, rng);
    const rolls = rollsFromEvents(result.events).map((roll) => ({ ...roll, id: nextRollId++ }));
    const texts = describeEvents(result.events);
    if (rolls.length === 0) {
      set({ rules: result.state, shownRules: result.state, eventLog: logEntries(eventLog, texts) });
    } else {
      set({ rules: result.state, heldLog: texts, pendingRolls: rolls, rollPhase: 'rolling' });
    }
    return result;
  }

  /** The dice panel is done: the HUD and the log catch up with the rules. */
  function finishRolls() {
    const { rules, eventLog, heldLog } = get();
    set({
      pendingRolls: [],
      rollPhase: 'rolling',
      shownRules: rules,
      eventLog: logEntries(eventLog, heldLog),
      heldLog: [],
    });
  }

  return {
    ...initialState(),

    movePlayer: (direction, deltaSeconds) => {
      const { player: current, dialogue, nearbyInteractableId, rules, pendingRolls } = get();
      const busy = dialogue !== null || pendingRolls.length > 0;
      const next = stepMovement(
        current,
        busy ? STAND_STILL : direction,
        deltaSeconds,
        collisionMapFor(rules),
        PLAYER_MOVEMENT,
      );
      if (next === current) return;
      const nearby =
        next.position === current.position
          ? nearbyInteractableId
          : nearestInteractableId(next.position, rules);
      set({ player: next, nearbyInteractableId: nearby });
    },

    interact: () => {
      const { dialogue, player, rules, pendingRolls } = get();
      if (pendingRolls.length > 0) {
        get().advanceRoll();
        return;
      }
      if (dialogue) {
        get().advanceDialogue();
        return;
      }
      // Checked against the current position, not the cached hint.
      const target = findNearestInteractable(player.position, activeInteractables(rules));
      if (!target) return;
      const { lines, choices } = conversationFor(target.id, rules);
      set({
        dialogue: startDialogue(target.id, lines, choices),
        // The hero stops and turns towards whoever it talks to.
        player: {
          ...player,
          moving: false,
          facing: facingFromDirection({
            x: target.position.x - player.position.x,
            z: target.position.z - player.position.z,
          }),
        },
      });
    },

    advanceDialogue: () => {
      const { dialogue, rules, pendingRolls } = get();
      if (pendingRolls.length > 0) {
        get().advanceRoll();
        return;
      }
      if (!dialogue) return;
      const next = advanceDialogue(dialogue);
      if (next === dialogue) return;
      // A fight or a defeat does not end by reading past it.
      if (next === null && isConversationLocked(rules)) return;
      set({ dialogue: next });
    },

    chooseOption: (index) => {
      const { dialogue, pendingRolls } = get();
      if (!dialogue || !isAwaitingChoice(dialogue) || pendingRolls.length > 0) return;
      const choice = dialogue.choices[index];
      if (!choice) return;
      switch (choice.effect.type) {
        case 'close':
          get().closeDialogue();
          return;
        case 'restart':
          get().restart();
          return;
        case 'action': {
          const result = dispatch(choice.effect.action);
          // What happened (rolls, loot, quest) is read out first, then the conversation
          // continues from the new state.
          // Rolls are shown by the dice panel, so the dialogue only tells what they led to.
          const outcome = describeEvents(result.events.filter((event) => !isRollEvent(event)));
          const next = conversationFor(dialogue.objectId, result.state);
          const lines: DialogueLine[] = [...next.lines];
          if (outcome.length > 0) lines.unshift({ speaker: 'narrator', text: outcome.join('\n') });
          const [first, ...rest] = lines;
          if (!first) return;
          set({ dialogue: startDialogue(dialogue.objectId, [first, ...rest], next.choices) });
          return;
        }
      }
    },

    closeDialogue: () => {
      const { dialogue, rules, player, pendingRolls } = get();
      if (pendingRolls.length > 0) {
        get().skipRolls();
        return;
      }
      if (!dialogue || isConversationLocked(rules)) return;
      // The object may be gone now (a defeated goblin), so the hint is recomputed.
      set({ dialogue: null, nearbyInteractableId: nearestInteractableId(player.position, rules) });
    },

    applyItem: (itemId) => {
      dispatch({ type: 'use_item', itemId });
    },

    restart: () => {
      set(initialState());
    },

    settleRoll: () => {
      const { pendingRolls, rollPhase } = get();
      if (pendingRolls.length > 0 && rollPhase === 'rolling') set({ rollPhase: 'settled' });
    },

    advanceRoll: () => {
      const { pendingRolls, rollPhase } = get();
      if (pendingRolls.length === 0) return;
      if (rollPhase === 'rolling') {
        set({ rollPhase: 'settled' });
        return;
      }
      if (pendingRolls.length === 1) finishRolls();
      else set({ pendingRolls: pendingRolls.slice(1), rollPhase: 'rolling' });
    },

    skipRolls: () => {
      if (get().pendingRolls.length > 0) finishRolls();
    },
  };
});
