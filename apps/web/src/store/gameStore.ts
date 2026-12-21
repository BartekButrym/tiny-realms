import { create } from 'zustand';
import {
  PLAYER_MOVEMENT,
  applyAction,
  createActorMovement,
  createInitialGameState,
  createSeededRng,
  facingFromDirection,
  findNearestInteractable,
  isGameOver,
  stepMovement,
  type ActionResult,
  type CombatEndReason,
  type ActorMovement,
  type GameAction,
  type GameEvent,
  type GameState,
  type ItemId,
  type Rng,
  type Vec2,
} from '@tiny-realms/engine';
import { combatChoices } from '../game/combat/combatView';
import { conversationFor } from '../game/dialogue/conversations';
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
  /**
   * How the last fight ended, shown on the combat panel until the player moves on (after a
   * defeat: until the restart). Null while fighting and outside combat.
   */
  readonly combatResult: CombatEndReason | null;
  /** What the last step of the fight led to, without the rolls (the dice panel shows them). */
  readonly combatNote: readonly string[];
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
  /** Picks option `index` (0-based) of the combat panel, or a reply on the last dialogue line. */
  readonly chooseOption: (index: number) => void;
  /** Ends the conversation (Escape); on the combat panel it only leaves a result screen. */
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

/** The combat panel is up: a fight is on, or its result is still on screen. */
export function isCombatShown(state: Pick<GameStoreState, 'rules' | 'combatResult'>): boolean {
  return state.rules.combat !== null || state.combatResult !== null;
}

/** What the last action led to, as text; the dice panel shows the rolls themselves. */
function outcomeTexts(events: readonly GameEvent[]): string[] {
  return describeEvents(events.filter((event) => !isRollEvent(event)));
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
    combatResult: null,
    combatNote: [],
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

  function chooseCombatOption(index: number) {
    const { rules, combatResult, player } = get();
    const choice = combatChoices(rules, combatResult)[index];
    if (!choice) return;
    switch (choice.effect.type) {
      case 'restart':
        get().restart();
        return;
      case 'dismiss':
        set({
          combatResult: null,
          combatNote: [],
          nearbyInteractableId: nearestInteractableId(player.position, rules),
        });
        return;
      case 'action': {
        const result = dispatch(choice.effect.action);
        const ended = result.events.find((event) => event.type === 'combat_ended');
        set({
          combatNote: outcomeTexts(result.events),
          combatResult: ended?.type === 'combat_ended' ? ended.outcome : null,
        });
        return;
      }
    }
  }

  return {
    ...initialState(),

    movePlayer: (direction, deltaSeconds) => {
      const state = get();
      const { player: current, dialogue, nearbyInteractableId, rules, pendingRolls } = state;
      const busy =
        dialogue !== null || pendingRolls.length > 0 || isCombatShown(state) || isGameOver(rules);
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
      if (dialogue || isCombatShown(get())) {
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
      const { dialogue, pendingRolls, combatResult } = get();
      if (pendingRolls.length > 0) {
        get().advanceRoll();
        return;
      }
      if (isCombatShown(get())) {
        // E on a result screen moves on; a fight itself needs a picked action.
        if (combatResult !== null && combatResult !== 'defeat') get().chooseOption(0);
        return;
      }
      if (!dialogue) return;
      const next = advanceDialogue(dialogue);
      if (next !== dialogue) set({ dialogue: next });
    },

    chooseOption: (index) => {
      const state = get();
      if (state.pendingRolls.length > 0) return;
      if (isCombatShown(state)) {
        chooseCombatOption(index);
        return;
      }
      const { dialogue } = state;
      if (!dialogue || !isAwaitingChoice(dialogue)) return;
      const choice = dialogue.choices[index];
      if (!choice) return;
      switch (choice.effect.type) {
        case 'close':
          get().closeDialogue();
          return;
        case 'action': {
          const result = dispatch(choice.effect.action);
          const outcome = outcomeTexts(result.events);
          if (result.state.combat !== null) {
            // The fight takes over: the combat panel replaces the conversation.
            set({ dialogue: null, combatNote: outcome, combatResult: null });
            return;
          }
          // What happened (loot, quest) is read out first, then the conversation continues
          // from the new state.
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
      const { dialogue, rules, player, pendingRolls, combatResult } = get();
      if (pendingRolls.length > 0) {
        get().skipRolls();
        return;
      }
      if (isCombatShown(get())) {
        // There is no walking away from a fight; a result screen (not a defeat) can be left.
        if (combatResult !== null && combatResult !== 'defeat') get().chooseOption(0);
        return;
      }
      if (!dialogue) return;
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
