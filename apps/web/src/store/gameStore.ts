import { create } from 'zustand';
import {
  ABILITIES,
  COMPANION_ID,
  ESCAPE_GRACE_SECONDS,
  FINAL_QUEST,
  FOLLOW,
  PLAYER_MOVEMENT,
  applyAction,
  createActorMovement,
  createFollower,
  createInitialGameState,
  createSeededRng,
  facingFromDirection,
  findNearestInteractable,
  isActionAllowed,
  isCompanionFollowing,
  isHeroFallen,
  isPositionFree,
  nearestFreePosition,
  placeFollower,
  questStatus,
  standingEnemies,
  stepFollower,
  stepLeaving,
  stepMovement,
  type Ability,
  type ActionResult,
  type CombatEndReason,
  type CombatState,
  type ActorMovement,
  type EncounterId,
  type EnemyId,
  type Follower,
  type GameAction,
  type GameEvent,
  type GameState,
  type ItemId,
  type QuestId,
  type Rng,
  type Vec2,
} from '@tiny-realms/engine';
import {
  type DialogueLine as GameMasterLine,
  type GameMasterNpcId,
  type GameMasterResponse,
  type GameMasterTrigger,
  type GameMasterTurnRequest,
  type GameMasterRemarkRequest,
  type RemarkSubject,
} from '@tiny-realms/shared';
import { clearSave, readSave, type LoadedGame } from '../game/save/saveGame';
import type { ScreenId } from '../game/screens/screens';
import { createGameMasterClient, type GameMasterClient } from '../api/gameMaster';
import { combatChoices } from '../game/combat/combatView';
import type { Conversation } from '../game/dialogue/conversation';
import { conversationAfter, conversationFor } from '../game/dialogue/conversations';
import {
  advanceDialogue,
  dialogueScript,
  isAwaitingChoice,
  isLastLine,
  startDialogue,
  type DialogueLine,
  type DialogueState,
} from '../game/dialogue/dialogue';
import { PLAYER_SPAWN, PLAYER_SPAWN_FACING } from '../game/forestMap';
import { START_REGIONS, discoverAt, type DiscoveredRegions } from '../game/world/discovery';
import { bridgeSwitchAtStart } from '../game/world/bridgeSwitch';
import type { BridgeState } from '../game/world/water';
import {
  companionStance,
  enemyPosition,
  fightStances,
  groupNear,
  type Stances,
} from '../game/world/enemies';
import { REST_SPOTS } from '../game/world/restSpots';
import {
  activeInteractables,
  bridgeOf,
  collisionMapFor,
  fightCollisionMap,
  heroPositionFrom,
} from '../game/world/worldMap';
import {
  getInteractable,
  isPickupObject,
  type ConversationId,
  type InteractableId,
} from '../game/interactables';
import {
  createCommentary,
  nextComment,
  type CommentSubject,
  withNews,
  withPause,
  type Commentary,
} from '../game/companion/commentary';
import { healingComment } from '../game/companion/comments';
import { isTrackable, nextTracked, trackableQuests } from '../game/quests/questView';
import { isRollEvent, rollsFromEvents, type RollDisplay } from '../game/dice/rollDisplay';
import {
  gameMasterNpc,
  gameMasterRequest,
  playerMessage,
  triggerAfter,
} from '../game/gameMaster/request';
import {
  AI_COMMENT_PAUSE_SECONDS,
  REMARK_CLIENT_TIMEOUT_MS,
  healingSubject,
  remarkRequest,
} from '../game/gameMaster/remark';
import { gameMasterTurn } from '../game/gameMaster/response';
import { describeEvents } from '../game/text/describeEvent';

const STAND_STILL: Vec2 = { x: 0, z: 0 };
/** How near is at her place in a fight, and how little of a step means that she is stuck. */
const STANCE_REACHED = 0.05;
const STANCE_STUCK = 1e-4;

/**
 * How long the browser waits for the Game Master. The server gives up on the model earlier
 * (`GAME_MASTER_TIMEOUT_MS`, 12 s by default) and answers with its fallback; this only covers
 * a backend that does not answer at all.
 */
export const GAME_MASTER_CLIENT_TIMEOUT_MS = 15_000;
/** The placeholder line shown while the Game Master answers. */
export const GAME_MASTER_WAITING_TEXT = '…';

/** How many recent event messages the HUD keeps. */
export const EVENT_LOG_SIZE = 6;

export type LogEntry = { readonly id: number; readonly text: string };

/** A roll waiting to be shown by the dice panel; `id` keys its animation. */
export type PendingRoll = RollDisplay & { readonly id: number };

/** Something the companion says on the way; `id` changes with every line. */
export type CompanionLine = {
  readonly id: number;
  readonly text: string;
  /** The words are the Game Master's (shown with its name); static lines leave it out. */
  readonly byGameMaster?: true;
};

export type ShownEvents = { readonly id: number; readonly events: readonly GameEvent[] };

/** The die of the first pending roll is still tumbling, or already shows its face. */
export type RollPhase = 'rolling' | 'settled';

export type GameStoreState = {
  /** The rules state. Only the engine (`applyAction`) produces new versions of it. */
  readonly rules: GameState;
  /** Randomness for the engine; replaced with a scripted one in tests. */
  readonly rng: Rng;
  /**
   * Asks the AI Game Master for the next turn of a conversation.
   * Null: no Game Master, the static conversations are used (tests, or no backend).
   */
  readonly gameMaster: GameMasterClient | null;
  /** The current Game Master conversation so far; only its last lines are sent (GDD 5.6). */
  readonly gmTranscript: readonly GameMasterLine[];
  readonly player: ActorMovement;
  /**
   * Where the companion walks while she follows, or null while she does not. Only movement: whether
   * she follows is in the rules, and one who has been sent away still walks out of sight. Not saved,
   * as she is always near the hero.
   */
  readonly companion: Follower | null;
  /** The last thing the companion has said outside a conversation. */
  readonly companionLine: CompanionLine | null;
  /** What the companion may still say of her own accord, and when. */
  readonly commentary: Commentary;
  /** The AI finds words for a comment of hers again from this time of play on. */
  readonly aiCommentFrom: number;
  /** The hero is in the middle of a hop: for the animation and the footsteps, never for the rules. */
  readonly jumping: boolean;
  /** The object E would interact with right now, or null when none is in range. */
  readonly nearbyInteractableId: InteractableId | null;
  /**
   * Seconds of walking about so far. The free-roaming enemies follow it on their routes, so they
   * stand still while anything is open. Not saved.
   */
  readonly worldClock: number;
  /** No enemy notices the hero before `worldClock` gets here: after an escape or a wake-up. */
  readonly graceUntil: number;
  /** The free-roaming enemies E would attack right now, or null. */
  readonly nearbyEncounterId: EncounterId | null;
  /** Where the enemies of the fight stand around the hero; empty outside one and for the goblin. */
  readonly stances: Stances;
  /** Where the companion steps up to in the fight; null outside one and until it is known. */
  readonly companionStance: Vec2 | null;
  /** The title screen has been left. Before that the hero does not move. */
  readonly started: boolean;
  /** The adventure saved on an earlier visit, offered on the title screen; null once left. */
  readonly savedGame: LoadedGame | null;
  /** The quest whose ending screen was closed to keep exploring; it does not come back. */
  readonly dismissedEnding: QuestId | null;
  /** Development only: the bridge as the switch has it. Null: as the quest has left it (`bridgeShown`). */
  readonly bridgeSwitch: BridgeState | null;
  /** The world map is open. The hero stands still meanwhile. */
  readonly mapOpen: boolean;
  /** The quest journal is open. The hero stands still meanwhile. */
  readonly journalOpen: boolean;
  /** The character panel is open. The hero stands still meanwhile. */
  readonly characterOpen: boolean;
  /** The regions the hero has been to, in the order they were found; the maps show only these. */
  readonly discoveredRegions: DiscoveredRegions;
  /** The quest the HUD and the world map follow. The player's choice, not part of the rules. */
  readonly trackedQuest: QuestId | null;
  /** The open conversation, or null. While it is open the hero does not move. */
  readonly dialogue: DialogueState<ConversationId> | null;
  /**
   * The rules state the HUD shows. It catches up with `rules` once the dice panel is done, so
   * HP and the event log do not give the result away while the die is still rolling.
   */
  readonly shownRules: GameState;
  /**
   * How the last fight ended, shown on the combat panel until the player moves on (after a
   * defeat: until the hero wakes up). Null while fighting and outside combat.
   */
  readonly combatResult: CombatEndReason | null;
  /** The fight as it was before its last step: a won one is no longer in the rules. */
  readonly lastFight: CombatState | null;
  /** What the last step of the fight led to, without the rolls (the dice panel shows them). */
  readonly combatNote: readonly string[];
  /** The latest engine events as text, newest last (also held back during the rolls). */
  readonly eventLog: readonly LogEntry[];
  /** Event texts of the last action, added to the log when its rolls have been seen. */
  readonly heldLog: readonly string[];
  /**
   * The engine events the player has just seen: of the last action, or (when it rolled dice)
   * once the dice panel is done. `id` changes every time, so the audio can react to each
   * batch once. Null before the first action.
   */
  readonly shownEvents: ShownEvents | null;
  /** Events of the last action, held back with `heldLog` until its rolls have been seen. */
  readonly heldEvents: readonly GameEvent[];
  /**
   * Rolls of the last action still to be shown, first on screen. While any are pending the
   * hero does not move and no new reply can be picked: the result comes before what follows.
   */
  readonly pendingRolls: readonly PendingRoll[];
  readonly rollPhase: RollPhase;
  /** Advances the hero by one frame; the engine decides where it ends up. */
  readonly movePlayer: (direction: Vec2, deltaSeconds: number, sprint?: boolean) => void;
  /** Moves the companion by one frame, after the hero. */
  readonly moveCompanion: (deltaSeconds: number) => void;
  /** Lets `deltaSeconds` pass for the free-roaming enemies, who may notice the hero. */
  readonly passTime: (deltaSeconds: number) => void;
  /** Space: a hop while walking or running. Only for the eye: the engine never knows. */
  readonly jump: () => void;
  /** The hop is over; the hero's model reports it. */
  readonly land: () => void;
  /** E: moves an open dialogue forward, otherwise interacts with the nearest object. */
  readonly interact: () => void;
  /** T: a talk with the companion at the hero's side, unless something else is going on. */
  readonly talkToCompanion: () => void;
  /** H: the companion tries to heal the hero, if the rules allow it. */
  readonly healByCompanion: () => void;
  /** Shows the next dialogue line, or closes the dialogue after the last one. */
  readonly advanceDialogue: () => void;
  /** Picks the option of the combat panel with this key, if it is there and can be picked. */
  readonly chooseInCombat: (key: string) => void;
  /**
   * Picks option `index` (0-based) of the combat panel, a reply on the last dialogue line, the
   * quest to track in the journal, or the ability to raise in the character panel.
   */
  readonly chooseOption: (index: number) => void;
  /** Ends the conversation or closes the map, the journal or the character panel (Escape); on the combat panel it only leaves a result screen. */
  readonly closeDialogue: () => void;
  /** Uses an item from the inventory (the health potion). */
  readonly applyItem: (itemId: ItemId) => void;
  /** Starts the adventure over: fresh rules state, hero back at the spawn point. */
  readonly restart: () => void;
  /** M: opens the world map, unless something else is going on, or closes it. */
  readonly toggleMap: () => void;
  /** J: opens the quest journal, unless something else is going on, or closes it. */
  readonly toggleJournal: () => void;
  /** C: opens the character panel, unless something else is going on, or closes it. */
  readonly toggleCharacter: () => void;
  /** Raises an ability for one of the hero's points, if the rules allow it. */
  readonly spendAbilityPoint: (ability: Ability) => void;
  /** Follows another quest, if the hero knows of it and it is not finished. */
  readonly trackQuest: (id: QuestId) => void;
  /** Development only: opens or breaks the bridge, from the browser console; null leaves it to the quest. */
  readonly setBridge: (bridge: BridgeState | null) => void;
  /** Leaves the title screen for a new adventure (a saved one is dropped). */
  readonly startAdventure: () => void;
  /** Leaves the title screen where the saved adventure stopped. */
  readonly continueAdventure: () => void;
  /** Leaves the ending screen to keep walking the forest. */
  readonly dismissEnding: () => void;
  /** The die animation finished: show the face and the result. */
  readonly settleRoll: () => void;
  /** E/Space/click on the dice panel: reveal the result, or move on to the next roll. */
  readonly advanceRoll: () => void;
  /** Escape on the dice panel: skip the remaining rolls (they stay in the event log). */
  readonly skipRolls: () => void;
};

/** Whether the bridge can be crossed. */
export function bridgeShown(state: Pick<GameStoreState, 'rules' | 'bridgeSwitch'>): BridgeState {
  return state.bridgeSwitch ?? bridgeOf(state.rules);
}

function nearestInteractableId(position: Vec2, rules: GameState): InteractableId | null {
  return findNearestInteractable(position, activeInteractables(rules))?.id ?? null;
}

/** A seed per page load; the engine itself never reads `Math.random`. */
function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

let nextLogId = 1;
let nextRollId = 1;
let nextShownEventsId = 1;
let nextCompanionLineId = 1;
let nextGameMasterRequestId = 1;

/** The Game Master turn in flight; at most one, for the open dialogue. */
let pendingTurn: {
  readonly id: number;
  readonly controller: AbortController;
  readonly timer: ReturnType<typeof setTimeout>;
  /** The static conversation this turn stands in for. */
  readonly fallback: () => Conversation;
} | null = null;

function cancelGameMasterRequest() {
  if (!pendingTurn) return;
  clearTimeout(pendingTurn.timer);
  pendingTurn.controller.abort();
  pendingTurn = null;
}

/**
 * A line of the companion that the AI is looking for words for. She says it when they come, or in
 * her static words after a short while. The game never waits for it.
 */
let pendingRemark: {
  readonly controller: AbortController;
  readonly timer: ReturnType<typeof setTimeout>;
  readonly fallback: (turn: number) => string;
  /** The dice of her healing are still on screen, so she must not give the result away. */
  held: boolean;
  /** What came back while it was held; null: nothing did. */
  answer?: string | null;
} | null = null;

function cancelRemark() {
  if (!pendingRemark) return;
  clearTimeout(pendingRemark.timer);
  pendingRemark.controller.abort();
  pendingRemark = null;
}

function logEntries(log: readonly LogEntry[], texts: readonly string[]): readonly LogEntry[] {
  if (texts.length === 0) return log;
  const added = texts.map((text) => ({ id: nextLogId++, text }));
  return [...log, ...added].slice(-EVENT_LOG_SIZE);
}

/**
 * The full screen on top of the game, if any: the title before the adventure starts, and the
 * summary once the final quest is completed, its last words have been read (no dialogue, no rolls)
 * and the player has not chosen to stay in the forest.
 */
export function screenShown(
  state: Pick<
    GameStoreState,
    'started' | 'dismissedEnding' | 'shownRules' | 'dialogue' | 'pendingRolls'
  >,
): ScreenId | null {
  if (!state.started) return 'title';
  const completed = questStatus(state.shownRules, FINAL_QUEST) === 'completed';
  const dismissed = state.dismissedEnding === FINAL_QUEST;
  if (completed && !dismissed && !state.dialogue && state.pendingRolls.length === 0) {
    return 'ending';
  }
  return null;
}

/** The fight on the combat panel: the one going on, or the one whose result is still on screen. */
export function combatShown(
  state: Pick<GameStoreState, 'rules' | 'lastFight'>,
): CombatState | null {
  return state.rules.combat ?? state.lastFight;
}

/** The combat panel is up: a fight is on, or its result is still on screen. */
export function isCombatShown(state: Pick<GameStoreState, 'rules' | 'combatResult'>): boolean {
  return state.rules.combat !== null || state.combatResult !== null;
}

/** The map, the journal or the character panel is open; only one at a time. */
function isPanelOpen(
  state: Pick<GameStoreState, 'mapOpen' | 'journalOpen' | 'characterOpen'>,
): boolean {
  return state.mapOpen || state.journalOpen || state.characterOpen;
}

/** Something other than walking has the player's attention: talk, dice, a fight, a screen, a panel. */
export function isBusy(state: GameStoreState): boolean {
  return (
    isPanelOpen(state) ||
    state.dialogue !== null ||
    state.pendingRolls.length > 0 ||
    isCombatShown(state) ||
    screenShown(state) !== null
  );
}

/** What the last action led to, as text; the dice panel shows the rolls themselves. */
function outcomeTexts(events: readonly GameEvent[]): string[] {
  return describeEvents(events.filter((event) => !isRollEvent(event)));
}

/** Lines as the Game Master contract has them. */
function transcriptLines(lines: readonly DialogueLine[]): GameMasterLine[] {
  return lines.map(({ speaker, text }) => ({ speaker, text }));
}

function defaultGameMaster(): GameMasterClient | null {
  return createGameMasterClient();
}

function initialState() {
  const rules = createInitialGameState();
  return {
    rules,
    rng: createSeededRng(randomSeed()),
    gameMaster: defaultGameMaster(),
    gmTranscript: [] as readonly GameMasterLine[],
    player: createActorMovement(PLAYER_SPAWN, PLAYER_SPAWN_FACING),
    companion: null as Follower | null,
    companionLine: null as CompanionLine | null,
    commentary: createCommentary(rules, []),
    aiCommentFrom: 0,
    jumping: false,
    nearbyInteractableId: nearestInteractableId(PLAYER_SPAWN, rules),
    worldClock: 0,
    graceUntil: 0,
    nearbyEncounterId: null as EncounterId | null,
    stances: {} as Stances,
    companionStance: null as Vec2 | null,
    started: false,
    savedGame: null as LoadedGame | null,
    dismissedEnding: null as QuestId | null,
    mapOpen: false,
    journalOpen: false,
    characterOpen: false,
    bridgeSwitch: bridgeSwitchAtStart(globalThis.location?.search ?? '', import.meta.env.DEV),
    discoveredRegions: START_REGIONS,
    trackedQuest: nextTracked(rules, null),
    dialogue: null,
    shownRules: rules,
    combatResult: null,
    lastFight: null as CombatState | null,
    combatNote: [],
    eventLog: [],
    heldLog: [],
    shownEvents: null as ShownEvents | null,
    heldEvents: [] as readonly GameEvent[],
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
    if (result.events.some((event) => event.type === 'quest_status_changed')) {
      set({
        trackedQuest: nextTracked(result.state, get().trackedQuest),
        commentary: withNews(get().commentary, result.events, result.state),
      });
    }
    if (rolls.length === 0) {
      set({
        rules: result.state,
        shownRules: result.state,
        eventLog: logEntries(eventLog, texts),
        shownEvents: { id: nextShownEventsId++, events: result.events },
      });
    } else {
      set({
        rules: result.state,
        heldLog: texts,
        heldEvents: result.events,
        pendingRolls: rolls,
        rollPhase: 'rolling',
      });
    }
    return result;
  }

  /** The companion says something; `line` gets a number that grows with every line. */
  function companionSays(line: (turn: number) => string) {
    const id = nextCompanionLineId++;
    set({ companionLine: { id, text: line(id) } });
  }

  /**
   * Asks the AI to find words for something the companion is about to say. Returns false when it
   * cannot: the caller then lets her say `fallback`, as she does here when no answer comes in time.
   * `held`: not before the dice panel is done (`releaseRemark`).
   */
  function askForRemark(
    about: RemarkSubject | CommentSubject,
    fallback: (turn: number) => string,
    held = false,
  ): boolean {
    const { gameMaster, rules } = get();
    if (!gameMaster) return false;
    // She does not say two things at once: the one still waiting is said as it is.
    settleRemark(null);
    let request: GameMasterRemarkRequest;
    try {
      request = remarkRequest(about, rules);
    } catch (error: unknown) {
      console.error('The Game Master contract does not cover this remark', error);
      return false;
    }
    const controller = new AbortController();
    const giveUp = () => {
      if (pendingRemark?.controller === controller) settleRemark(null);
    };
    const timer = setTimeout(giveUp, REMARK_CLIENT_TIMEOUT_MS);
    pendingRemark = { controller, timer, fallback, held };
    gameMaster.remark(request, controller.signal).then((response) => {
      if (pendingRemark?.controller !== controller) return;
      settleRemark(response.source === 'ai' ? response.text : null);
    }, giveUp);
    return true;
  }

  /** The words are here, or null when there are none. */
  function settleRemark(text: string | null) {
    const remark = pendingRemark;
    if (!remark || remark.answer !== undefined) return;
    if (remark.held) {
      clearTimeout(remark.timer);
      if (text === null) remark.controller.abort();
      remark.answer = text;
      return;
    }
    cancelRemark();
    // She may have been sent away meanwhile.
    if (!isCompanionFollowing(get().rules)) return;
    if (text === null) companionSays(remark.fallback);
    else set({ companionLine: { id: nextCompanionLineId++, text, byGameMaster: true } });
  }

  /** The dice have been seen: she speaks as soon as she has the words. False: nothing was asked. */
  function releaseRemark(): boolean {
    if (!pendingRemark?.held) return false;
    const { answer } = pendingRemark;
    pendingRemark.held = false;
    delete pendingRemark.answer;
    if (answer !== undefined) settleRemark(answer);
    return true;
  }

  /** The dice panel is done: the HUD and the log catch up with the rules. */
  function finishRolls() {
    const { rules, eventLog, heldLog, heldEvents, stances } = get();
    set({
      pendingRolls: [],
      rollPhase: 'rolling',
      shownRules: rules,
      eventLog: logEntries(eventLog, heldLog),
      heldLog: [],
      shownEvents: { id: nextShownEventsId++, events: heldEvents },
      heldEvents: [],
    });
    const healing = heldEvents.find((event) => event.type === 'companion_healing');
    if (healing) {
      set({ commentary: withPause(get().commentary, get().worldClock) });
      // In a fight her words are on the panel: nothing else is on screen.
      if (!isCombatShown(get())) {
        if (!releaseRemark()) companionSays((turn) => healingComment(healing, turn));
      } else if (get().combatResult === null) {
        const text = `Mira: “${healingComment(healing, nextCompanionLineId++)}”`;
        set({ combatNote: [...get().combatNote, text] });
      }
    }
    // The failed check has been seen: now the enemies come at the hero.
    if (rules.combat && Object.keys(stances).length === 0) takeStances(rules.combat.encounterId);
  }

  /**
   * Shows `prefix` (what just happened), then a waiting line, and asks the Game Master for the
   * next turn (GDD 5.3). Returns false when there is no Game Master, or nothing it could be asked:
   * the caller then shows the static conversation, which is also what `fallback` gives when no
   * answer comes. Whatever the answer, the engine state is not touched here.
   */
  function askGameMaster(
    objectId: ConversationId,
    npcId: GameMasterNpcId,
    trigger: () => GameMasterTrigger,
    prefix: readonly DialogueLine[],
    fallback: () => Conversation,
  ): boolean {
    const { gameMaster, rules, gmTranscript } = get();
    if (!gameMaster) return false;
    cancelGameMasterRequest();
    let request: GameMasterTurnRequest;
    try {
      const { choices } = fallback();
      request = gameMasterRequest(npcId, rules, trigger(), gmTranscript, choices);
    } catch (error: unknown) {
      console.error('The Game Master contract does not cover this conversation', error);
      return false;
    }
    const waiting: DialogueLine = { speaker: npcId, text: GAME_MASTER_WAITING_TEXT };
    set({
      dialogue: { ...startDialogue(objectId, dialogueScript([...prefix, waiting])), waiting: true },
    });

    const controller = new AbortController();
    const id = nextGameMasterRequestId++;
    const timer = setTimeout(() => controller.abort(), GAME_MASTER_CLIENT_TIMEOUT_MS);
    pendingTurn = { id, controller, timer, fallback };
    gameMaster.turn(request, controller.signal).then(
      (response) => {
        if (pendingTurn?.id === id) settleGameMaster(response);
      },
      () => {
        if (pendingTurn?.id === id) settleGameMaster(null);
      },
    );
    return true;
  }

  /**
   * Puts the answer in place of the waiting line: the AI turn when the AI wrote it, otherwise
   * (fallback, error, timeout, skipped) the static conversation for the current state.
   */
  function settleGameMaster(response: GameMasterResponse | null) {
    const { dialogue, rules, gmTranscript } = get();
    const fallback = pendingTurn?.fallback;
    cancelGameMasterRequest();
    if (!dialogue?.waiting) return;
    const turn =
      response?.source === 'ai'
        ? gameMasterTurn(response, rules)
        : (fallback?.() ?? conversationFor(dialogue.objectId, rules));
    set({
      dialogue: {
        objectId: dialogue.objectId,
        lines: dialogueScript([...dialogue.lines.slice(0, -1), ...turn.lines]),
        lineIndex: dialogue.lineIndex,
        choices: turn.choices,
      },
      gmTranscript: [...gmTranscript, ...transcriptLines(turn.lines)],
    });
  }

  /** The hero stops and turns towards `target`. */
  function facing(player: ActorMovement, target: Vec2): ActorMovement {
    const { x, z } = player.position;
    return {
      ...player,
      moving: false,
      sprinting: false,
      facing: facingFromDirection({ x: target.x - x, z: target.z - z }),
    };
  }

  /** The hero turns to somebody or something, and the conversation begins. */
  function talkTo(id: ConversationId, position: Vec2, isCharacter: boolean) {
    set({ gmTranscript: [], player: facing(get().player, position) });
    // Quests may wait for this talk; what is said next already knows of it.
    if (isCharacter) dispatch({ type: 'talk_to', characterId: id });
    // Characters are voiced by the Game Master when there is one.
    const npc = gameMasterNpc(id, get().rules);
    const conversation = () => conversationFor(id, get().rules);
    if (npc && askGameMaster(id, npc, () => ({ type: 'talk' }), [], conversation)) return;
    const { lines, choices } = conversation();
    set({ dialogue: startDialogue(id, lines, choices) });
  }

  /** Whom the companion looks at in the open conversation, or while she heals. */
  function speakerPosition(): Vec2 | null {
    const { dialogue, player, companion, pendingRolls } = get();
    // Outside a conversation the only dice are those of her healing.
    if (!dialogue) return pendingRolls.length > 0 ? player.position : null;
    // Also in the one that sends her away, until it is closed.
    const isHers = dialogue.objectId === COMPANION_ID && companion !== null;
    return isHers ? player.position : getInteractable(dialogue.objectId).position;
  }

  /** The enemies of the fight that has just begun step up to the hero. */
  function takeStances(encounterId: EncounterId) {
    const { rules, player, worldClock } = get();
    const map = fightCollisionMap(rules, bridgeShown(get()), encounterId);
    const isFree = (p: Vec2) => isPositionFree(p, PLAYER_MOVEMENT.radius, map);
    const stances = fightStances(rules, encounterId, player.position, worldClock, isFree);
    set({ stances, nearbyEncounterId: null });
    turnToEnemy(Object.keys(stances)[0]);
  }

  /** Where an enemy of the fight is; the goblin is an object of its own and never moves. */
  function enemySpot(id: EnemyId): Vec2 {
    const { rules, stances, worldClock } = get();
    return (
      stances[id] ?? enemyPosition(rules, id, worldClock) ?? getInteractable('goblin').position
    );
  }

  /** The companion in a fight: she steps up to her place beside the hero, and stays there. */
  function companionInFight(current: Follower, deltaSeconds: number): Follower {
    const { rules, player, pendingRolls, companionStance: known } = get();
    const { combat } = rules;
    const { actor } = current;
    // The enemies wait for the failed check to be seen as well (`finishRolls`).
    if (!known && (!combat || pendingRolls.length > 0)) return current;
    const map = combat
      ? fightCollisionMap(rules, bridgeShown(get()), combat.encounterId)
      : collisionMapFor(rules, bridgeShown(get()));
    const enemies = combat ? standingEnemies(rules, combat.encounterId).map(enemySpot) : [];
    const isFree = (p: Vec2) => isPositionFree(p, PLAYER_MOVEMENT.radius, map);
    const spot = known ?? companionStance(player.position, enemies, actor.position, isFree);
    if (!known) set({ companionStance: spot });

    const way = { x: spot.x - actor.position.x, z: spot.z - actor.position.z };
    const left = Math.hypot(way.x, way.z);
    const arrived = (): Follower => {
      const [enemy] = enemies;
      const looking = enemy ? facing(actor, enemy) : { ...actor, moving: false, sprinting: false };
      return { ...current, actor: looking };
    };
    if (left <= STANCE_REACHED) return !known || actor.moving ? arrived() : current;
    const seconds = Math.min(deltaSeconds, left / PLAYER_MOVEMENT.speed);
    const next = stepMovement(actor, way, seconds, map, PLAYER_MOVEMENT);
    const walked = Math.hypot(
      next.position.x - actor.position.x,
      next.position.z - actor.position.z,
    );
    if (deltaSeconds > 0 && walked < STANCE_STUCK) {
      // Something is in the way: this place is as good.
      set({ companionStance: actor.position });
      return arrived();
    }
    return { ...current, actor: next };
  }

  /** One frame of her way out of sight, or null once she is gone. */
  function leaving(companion: Follower, deltaSeconds: number): Follower | null {
    const { rules, player } = get();
    const inn = getInteractable(COMPANION_ID).position;
    const { x, z } = player.position;
    // With the inn in view she would be there twice.
    if (Math.hypot(inn.x - x, inn.z - z) < FOLLOW.leaveDistance) return null;
    const map = collisionMapFor(rules, bridgeShown(get()));
    return stepLeaving(companion, player, deltaSeconds, map, PLAYER_MOVEMENT);
  }

  function turnToEnemy(id: EnemyId | undefined) {
    const { stances, player } = get();
    const at = id === undefined ? undefined : stances[id];
    if (at) set({ player: facing(player, at) });
  }

  /** A fight with free-roaming enemies: they noticed the hero, or the hero attacks them. */
  function startFight(encounterId: EncounterId, ambush: boolean) {
    const result = dispatch({
      type: 'start_combat',
      encounterId,
      ...(ambush ? { ambush: true as const } : {}),
    });
    if (result.state.combat === null) return;
    set({ combatNote: outcomeTexts(result.events), combatResult: null, lastFight: null });
    takeStances(encounterId);
  }

  /** The panel goes away and the hero can walk on; for a moment nobody attacks. */
  function leaveFight() {
    const { rules, player, worldClock } = get();
    set({
      combatResult: null,
      lastFight: null,
      combatNote: [],
      stances: {},
      companionStance: null,
      graceUntil: worldClock + ESCAPE_GRACE_SECONDS,
      nearbyInteractableId: nearestInteractableId(player.position, rules),
      nearbyEncounterId: groupNear(rules, player.position, worldClock)?.encounterId ?? null,
    });
  }

  /** After a defeat: the rules decide in what shape, this only moves the hero to the bed. */
  function wakeUp() {
    const { state } = dispatch({ type: 'wake_up' });
    if (isHeroFallen(state)) return;
    const spot = REST_SPOTS[state.restPlace];
    set({
      player: createActorMovement(spot.position, spot.facing),
      discoveredRegions: discoverAt(get().discoveredRegions, spot.position),
    });
    leaveFight();
  }

  return {
    ...initialState(),
    // Only a fresh page load offers the saved adventure; restarts do not.
    savedGame: readSave(),

    chooseInCombat: (key) => {
      const { rules, combatResult, pendingRolls } = get();
      if (pendingRolls.length > 0 || isPanelOpen(get())) return;
      const choice = combatChoices(rules, combatResult).find((option) => option.key === key);
      if (!choice?.available) return;
      if (choice.effect.type === 'dismiss') {
        leaveFight();
      } else if (choice.effect.type === 'wake_up') {
        wakeUp();
      } else {
        const { action } = choice.effect;
        const { companion } = get();
        if (action.type === 'attack' && rules.combat?.turn !== COMPANION_ID) {
          turnToEnemy(action.targetId);
        } else if (action.type === 'attack' && companion) {
          const actor = facing(companion.actor, enemySpot(action.targetId));
          set({ companion: { ...companion, actor } });
        }
        const result = dispatch(action);
        const ended = result.events.find((event) => event.type === 'combat_ended');
        set({
          combatNote: outcomeTexts(result.events),
          combatResult: ended?.type === 'combat_ended' ? ended.outcome : null,
          lastFight: rules.combat,
        });
      }
    },

    movePlayer: (direction, deltaSeconds, sprint = false) => {
      const state = get();
      const { player: current, nearbyInteractableId, rules } = state;
      const busy = isBusy(state);
      const next = stepMovement(
        current,
        busy ? STAND_STILL : direction,
        deltaSeconds,
        collisionMapFor(rules, bridgeShown(state)),
        PLAYER_MOVEMENT,
        sprint,
      );
      if (next === current) return;
      const nearby =
        next.position === current.position
          ? nearbyInteractableId
          : nearestInteractableId(next.position, rules);
      set({
        player: next,
        nearbyInteractableId: nearby,
        discoveredRegions: discoverAt(state.discoveredRegions, next.position),
      });
    },

    moveCompanion: (deltaSeconds) => {
      const state = get();
      const { rules, player, started, companion } = state;
      if (!started) return;
      if (!isCompanionFollowing(rules)) {
        // Sent away: she hears the hero out, and leaves.
        if (companion && !isBusy(state)) set({ companion: leaving(companion, deltaSeconds) });
        return;
      }
      const map = collisionMapFor(rules, bridgeShown(state));
      const current = companion ?? placeFollower(player, map, PLAYER_MOVEMENT.radius);
      // In a conversation she finishes her steps.
      const isFight = isCombatShown(state);
      let next = isFight
        ? companionInFight(current, deltaSeconds)
        : stepFollower(current, player, deltaSeconds, map, PLAYER_MOVEMENT);
      const speaker = isFight ? null : speakerPosition();
      if (speaker && !next.actor.moving) next = { ...next, actor: facing(next.actor, speaker) };
      if (next !== companion) set({ companion: next });
    },

    passTime: (deltaSeconds) => {
      const state = get();
      if (deltaSeconds <= 0 || isBusy(state)) return;
      const { rules, player, graceUntil, nearbyEncounterId } = state;
      const worldClock = state.worldClock + deltaSeconds;
      const group = groupNear(rules, player.position, worldClock);
      const near = group?.encounterId ?? null;
      set(near === nearbyEncounterId ? { worldClock } : { worldClock, nearbyEncounterId: near });
      if (group?.noticed && worldClock >= graceUntil) {
        startFight(group.encounterId, true);
        return;
      }
      const { commentary, comment } = nextComment(state.commentary, {
        rules,
        position: player.position,
        clock: worldClock,
        turn: nextCompanionLineId,
      });
      if (commentary !== state.commentary) set({ commentary });
      if (comment === null) return;
      const { line, about } = comment;
      if (worldClock >= state.aiCommentFrom && askForRemark(about, () => line)) {
        set({ aiCommentFrom: worldClock + AI_COMMENT_PAUSE_SECONDS });
      } else {
        companionSays(() => line);
      }
    },

    jump: () => {
      const { player, jumping } = get();
      if (player.moving && !jumping) set({ jumping: true });
    },

    land: () => {
      if (get().jumping) set({ jumping: false });
    },

    toggleMap: () => {
      const state = get();
      if (state.mapOpen) set({ mapOpen: false });
      else if (!isBusy(state)) set({ mapOpen: true });
    },

    toggleJournal: () => {
      const state = get();
      if (state.journalOpen) set({ journalOpen: false });
      else if (!isBusy(state)) set({ journalOpen: true });
    },

    toggleCharacter: () => {
      const state = get();
      if (state.characterOpen) set({ characterOpen: false });
      else if (!isBusy(state)) set({ characterOpen: true });
    },

    interact: () => {
      if (isPanelOpen(get())) return;
      if (screenShown(get())) {
        get().advanceDialogue();
        return;
      }
      const { dialogue, player, pendingRolls } = get();
      if (pendingRolls.length > 0) {
        get().advanceRoll();
        return;
      }
      if (dialogue || isCombatShown(get())) {
        get().advanceDialogue();
        return;
      }
      // Checked against the current position, not the cached hint.
      const { rules, worldClock } = get();
      const target = findNearestInteractable(player.position, activeInteractables(rules));
      if (!target) {
        const group = groupNear(rules, player.position, worldClock);
        if (group) startFight(group.encounterId, false);
        return;
      }
      if (isPickupObject(target)) {
        const { questId, id: pickupId } = target;
        const { state } = dispatch({ type: 'pick_up', questId, pickupId });
        set({
          player: facing(player, target.position),
          nearbyInteractableId: nearestInteractableId(player.position, state),
        });
        return;
      }
      talkTo(target.id, target.position, target.type === 'npc' || target.type === 'enemy');
    },

    talkToCompanion: () => {
      const { rules, companion } = get();
      if (isBusy(get()) || !isCompanionFollowing(rules)) return;
      talkTo(COMPANION_ID, (companion?.actor ?? get().player).position, true);
    },

    healByCompanion: () => {
      if (isBusy(get()) || !isCompanionFollowing(get().rules)) return;
      // A refusal is told in the event log.
      const { events } = dispatch({ type: 'companion_heal' });
      const healing = events.find((event) => event.type === 'companion_healing');
      // Asked while the dice roll, so that her words are there when they lie still.
      if (healing) {
        askForRemark(healingSubject(healing), (turn) => healingComment(healing, turn), true);
      }
    },

    advanceDialogue: () => {
      if (isPanelOpen(get())) return;
      // E/Space/Enter on a full screen takes its first option.
      if (screenShown(get())) {
        get().chooseOption(0);
        return;
      }
      const { dialogue, pendingRolls, combatResult } = get();
      if (pendingRolls.length > 0) {
        get().advanceRoll();
        return;
      }
      if (isCombatShown(get())) {
        // E on a result screen moves on; a fight itself needs a picked action.
        if (combatResult !== null) get().chooseOption(0);
        return;
      }
      if (!dialogue) return;
      if (dialogue.waiting && isLastLine(dialogue)) {
        // No waiting on the AI: E shows the static answer right away.
        settleGameMaster(null);
        return;
      }
      const next = advanceDialogue(dialogue);
      if (next !== dialogue) set({ dialogue: next });
    },

    chooseOption: (index) => {
      const state = get();
      if (state.mapOpen) return;
      if (state.journalOpen) {
        const id = trackableQuests(state.shownRules)[index];
        if (id !== undefined) state.trackQuest(id);
        return;
      }
      if (state.characterOpen) {
        const ability = ABILITIES[index];
        if (ability !== undefined) state.spendAbilityPoint(ability);
        return;
      }
      const screen = screenShown(state);
      if (screen === 'title') {
        const hasSave = state.savedGame !== null;
        if (index === 0) {
          if (hasSave) get().continueAdventure();
          else get().startAdventure();
        } else if (index === 1 && hasSave) {
          get().startAdventure();
        }
        return;
      }
      if (screen === 'ending') {
        if (index === 0) get().dismissEnding();
        else if (index === 1) get().restart();
        return;
      }
      if (state.pendingRolls.length > 0) return;
      if (isCombatShown(state)) {
        get().chooseInCombat(String(index + 1));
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
        case 'talk': {
          // Said to the Game Master; nothing reaches the engine.
          const { objectId } = dialogue;
          const npc = gameMasterNpc(objectId, get().rules);
          const message = playerMessage(choice.effect.message);
          set({ gmTranscript: [...state.gmTranscript, { speaker: 'player', text: message }] });
          const trigger = () => ({ type: 'talk', playerMessage: message }) as const;
          const conversation = () => conversationFor(objectId, get().rules);
          if (npc && askGameMaster(objectId, npc, trigger, [], conversation)) return;
          get().closeDialogue();
          return;
        }
        case 'action': {
          const { objectId } = dialogue;
          const { action } = choice.effect;
          const result = dispatch(action);
          if (result.events.some((event) => event.type === 'companion_joined')) {
            // She walks along from where she stands.
            const { position, facing: heading } = getInteractable(COMPANION_ID);
            set({ companion: createFollower(createActorMovement(position, heading)) });
          }
          const outcome = outcomeTexts(result.events);
          if (result.state.combat !== null) {
            // The fight takes over: the combat panel replaces the conversation.
            cancelGameMasterRequest();
            set({ dialogue: null, combatNote: outcome, combatResult: null, lastFight: null });
            // After a failed check they wait until the player has seen it (`finishRolls`).
            if (get().pendingRolls.length === 0) takeStances(result.state.combat.encounterId);
            return;
          }
          // What happened (loot, quest) is read out first, then the conversation continues
          // from the new state: the Game Master narrates it (a check result goes to it, GDD
          // 5.3 step 9), or the static conversation does.
          const told: DialogueLine[] =
            outcome.length > 0 ? [{ speaker: 'narrator', text: outcome.join('\n') }] : [];
          set({
            gmTranscript: [
              ...state.gmTranscript,
              { speaker: 'player', text: playerMessage(choice.label) },
              ...transcriptLines(told),
            ],
          });
          const npc = gameMasterNpc(objectId, get().rules);
          const trigger = () => triggerAfter(action, result.events, choice.label);
          const conversation = () =>
            conversationAfter(result.events) ?? conversationFor(objectId, get().rules);
          if (npc && askGameMaster(objectId, npc, trigger, told, conversation)) return;
          const next = conversation();
          const lines = dialogueScript([...told, ...next.lines]);
          set({ dialogue: startDialogue(objectId, lines, next.choices) });
          return;
        }
      }
    },

    closeDialogue: () => {
      if (isPanelOpen(get())) {
        set({ mapOpen: false, journalOpen: false, characterOpen: false });
        return;
      }
      // Escape leaves the ending to the forest; the title needs a start.
      if (screenShown(get()) === 'ending') {
        get().dismissEnding();
        return;
      }
      const { dialogue, rules, player, pendingRolls, combatResult } = get();
      if (pendingRolls.length > 0) {
        get().skipRolls();
        return;
      }
      if (isCombatShown(get())) {
        // There is no walking away from a fight; a result screen can be left.
        if (combatResult !== null) get().chooseOption(0);
        return;
      }
      if (!dialogue) return;
      cancelGameMasterRequest();
      // The object may be gone now (a defeated goblin), so the hint is recomputed.
      set({ dialogue: null, nearbyInteractableId: nearestInteractableId(player.position, rules) });
    },

    applyItem: (itemId) => {
      dispatch({ type: 'use_item', itemId });
    },

    restart: () => {
      cancelGameMasterRequest();
      cancelRemark();
      // A fresh adventure, with the same Game Master connection.
      // Straight back into the forest: the title is only shown once.
      const { gameMaster, bridgeSwitch } = get();
      set({ ...initialState(), gameMaster, bridgeSwitch, started: true });
    },

    spendAbilityPoint: (ability) => {
      const action = { type: 'spend_ability_point', ability } as const;
      if (isActionAllowed(get().rules, action)) dispatch(action);
    },

    trackQuest: (id) => {
      if (isTrackable(get().shownRules, id)) set({ trackedQuest: id });
    },

    setBridge: (bridgeSwitch) => {
      const { player, rules } = get();
      // Whoever stands on the bridge as it breaks is put on the bank.
      const position = nearestFreePosition(
        player.position,
        PLAYER_MOVEMENT.radius,
        collisionMapFor(rules, bridgeShown({ rules, bridgeSwitch })),
      );
      set({ bridgeSwitch, player: { ...player, position } });
    },

    startAdventure: () => {
      if (get().started) return;
      if (get().savedGame) clearSave();
      set({ started: true, savedGame: null });
    },

    continueAdventure: () => {
      const { started, savedGame } = get();
      if (started || !savedGame) return;
      const { rules, hero, dismissedEnding, discoveredRegions, trackedQuest, companionRegions } =
        savedGame;
      // A building may stand by now where the hero was when the game was saved.
      const bridge = bridgeShown({ rules, bridgeSwitch: get().bridgeSwitch });
      const position = heroPositionFrom(hero, rules, bridge);
      set({
        rules,
        shownRules: rules,
        player: createActorMovement(position, hero.facing),
        nearbyInteractableId: nearestInteractableId(position, rules),
        dismissedEnding,
        discoveredRegions,
        trackedQuest,
        commentary: createCommentary(rules, companionRegions),
        started: true,
        savedGame: null,
        graceUntil: ESCAPE_GRACE_SECONDS,
      });
      // Reloading the page after a defeat does not undo it.
      if (isHeroFallen(rules)) wakeUp();
      else if (rules.combat) takeStances(rules.combat.encounterId);
    },

    dismissEnding: () => {
      set({ dismissedEnding: FINAL_QUEST });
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
