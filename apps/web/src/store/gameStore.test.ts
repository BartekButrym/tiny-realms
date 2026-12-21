import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PLAYER_MOVEMENT, facingFromDirection } from '@tiny-realms/engine';
import { DIALOGUE_SCRIPTS } from '../game/dialogue/scripts';
import { PLAYER_SPAWN } from '../game/forestMap';
import { getInteractable, type InteractableId } from '../game/interactables';
import { useGameStore } from './gameStore';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();

/** Walks the hero from the spawn point straight towards an object for `seconds`. */
function walkTowards(id: InteractableId, seconds = 0.5) {
  const target = getInteractable(id).position;
  for (let t = 0; t < seconds; t += 1 / 60) {
    const { position } = game().player;
    game().movePlayer({ x: target.x - position.x, z: target.z - position.z }, 1 / 60);
  }
}

describe('useGameStore', () => {
  beforeEach(() => {
    useGameStore.setState(initialState, true);
  });

  it('starts the hero idle at the spawn point', () => {
    const { player } = game();
    expect(player.position).toEqual(PLAYER_SPAWN);
    expect(player.moving).toBe(false);
  });

  it('moves the hero through the engine at the configured speed', () => {
    game().movePlayer({ x: -1, z: 0 }, 0.05);
    const { player } = game();
    expect(player.position.x).toBeCloseTo(PLAYER_SPAWN.x - PLAYER_MOVEMENT.speed * 0.05);
    expect(player.position.z).toBeCloseTo(PLAYER_SPAWN.z);
    expect(player.moving).toBe(true);
  });

  it('does not notify subscribers while the hero stands still', () => {
    const listener = vi.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    game().movePlayer({ x: 0, z: 0 }, 1 / 60);
    unsubscribe();
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('useGameStore interactions', () => {
  beforeEach(() => {
    useGameStore.setState(initialState, true);
  });

  it('has nothing to interact with at the spawn point', () => {
    expect(game().nearbyInteractableId).toBeNull();
    game().interact();
    expect(game().dialogue).toBeNull();
  });

  it('detects the nearest object as the hero walks up to it', () => {
    walkTowards('ranger');
    expect(game().nearbyInteractableId).toBe('ranger');
  });

  it('forgets the object when the hero walks away', () => {
    walkTowards('ranger');
    // Back up the screen, towards the path, for one second.
    for (let t = 0; t < 1; t += 0.1) game().movePlayer({ x: -1, z: -1 }, 0.1);
    expect(game().nearbyInteractableId).toBeNull();
  });

  it('opens the dialogue of the nearby object on E and turns the hero towards it', () => {
    walkTowards('ranger');
    game().interact();
    const { dialogue, player } = game();
    expect(dialogue).toEqual({
      objectId: 'ranger',
      lines: DIALOGUE_SCRIPTS.ranger,
      lineIndex: 0,
    });
    const ranger = getInteractable('ranger').position;
    expect(player.facing).toBeCloseTo(
      facingFromDirection({ x: ranger.x - player.position.x, z: ranger.z - player.position.z }),
    );
    expect(player.moving).toBe(false);
  });

  it('moves through the lines on E and closes after the last one', () => {
    walkTowards('ranger');
    game().interact();
    for (let line = 1; line < DIALOGUE_SCRIPTS.ranger.length; line += 1) {
      game().interact();
      expect(game().dialogue?.lineIndex).toBe(line);
    }
    game().interact();
    expect(game().dialogue).toBeNull();
  });

  it('closes the dialogue at any line', () => {
    walkTowards('camp_chest', 1);
    expect(game().nearbyInteractableId).toBe('camp_chest');
    game().interact();
    expect(game().dialogue?.objectId).toBe('camp_chest');
    game().closeDialogue();
    expect(game().dialogue).toBeNull();
    expect(game().nearbyInteractableId).toBe('camp_chest');
  });

  it('keeps the hero in place while a dialogue is open', () => {
    walkTowards('ranger');
    game().interact();
    const before = game().player;
    game().movePlayer({ x: -1, z: 0 }, 0.1);
    expect(game().player).toBe(before);
    game().closeDialogue();
    game().movePlayer({ x: -1, z: 0 }, 0.1);
    expect(game().player.position.x).toBeLessThan(before.position.x);
  });

  it('ignores advance and close without an open dialogue', () => {
    const listener = vi.fn();
    const unsubscribe = useGameStore.subscribe(listener);
    game().advanceDialogue();
    game().closeDialogue();
    unsubscribe();
    expect(listener).not.toHaveBeenCalled();
  });
});
