import { create } from 'zustand';
import {
  PLAYER_MOVEMENT,
  createActorMovement,
  facingFromDirection,
  findNearestInteractable,
  stepMovement,
  type ActorMovement,
  type Vec2,
} from '@tiny-realms/engine';
import { advanceDialogue, startDialogue, type DialogueState } from '../game/dialogue/dialogue';
import { DIALOGUE_SCRIPTS } from '../game/dialogue/scripts';
import { FOREST_COLLISION_MAP, PLAYER_SPAWN, PLAYER_SPAWN_FACING } from '../game/forestMap';
import { FOREST_INTERACTABLES, type InteractableId } from '../game/interactables';

const STAND_STILL: Vec2 = { x: 0, z: 0 };

type GameStoreState = {
  readonly player: ActorMovement;
  /** The object E would interact with right now, or null when none is in range. */
  readonly nearbyInteractableId: InteractableId | null;
  /** The open conversation, or null. While it is open the hero does not move. */
  readonly dialogue: DialogueState<InteractableId> | null;
  /** Advances the hero by one frame; the engine decides where it ends up. */
  readonly movePlayer: (direction: Vec2, deltaSeconds: number) => void;
  /** E: moves an open dialogue forward, otherwise interacts with the nearest object. */
  readonly interact: () => void;
  /** Shows the next dialogue line, or closes the dialogue after the last one. */
  readonly advanceDialogue: () => void;
  readonly closeDialogue: () => void;
};

function nearestInteractableId(position: Vec2): InteractableId | null {
  return findNearestInteractable(position, FOREST_INTERACTABLES)?.id ?? null;
}

/**
 * Store adapter for game state. It only keeps what the engine returns: components dispatch
 * intents (a direction and a frame time, "interact") and never write positions themselves.
 *
 * The player changes every frame while walking, so render code reads it with
 * `useGameStore.getState()` inside `useFrame` instead of subscribing, to avoid a React
 * render per frame. `nearbyInteractableId` and `dialogue` change rarely, so the HUD
 * subscribes to them.
 */
export const useGameStore = create<GameStoreState>()((set, get) => ({
  player: createActorMovement(PLAYER_SPAWN, PLAYER_SPAWN_FACING),
  nearbyInteractableId: nearestInteractableId(PLAYER_SPAWN),
  dialogue: null,

  movePlayer: (direction, deltaSeconds) => {
    const { player: current, dialogue, nearbyInteractableId } = get();
    const next = stepMovement(
      current,
      dialogue ? STAND_STILL : direction,
      deltaSeconds,
      FOREST_COLLISION_MAP,
      PLAYER_MOVEMENT,
    );
    if (next === current) return;
    const nearby =
      next.position === current.position
        ? nearbyInteractableId
        : nearestInteractableId(next.position);
    set({ player: next, nearbyInteractableId: nearby });
  },

  interact: () => {
    const { dialogue, player } = get();
    if (dialogue) {
      get().advanceDialogue();
      return;
    }
    // Checked against the current position, not the cached hint.
    const target = findNearestInteractable(player.position, FOREST_INTERACTABLES);
    if (!target) return;
    set({
      dialogue: startDialogue(target.id, DIALOGUE_SCRIPTS[target.id]),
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
    const { dialogue } = get();
    if (dialogue) set({ dialogue: advanceDialogue(dialogue) });
  },

  closeDialogue: () => {
    if (get().dialogue) set({ dialogue: null });
  },
}));
