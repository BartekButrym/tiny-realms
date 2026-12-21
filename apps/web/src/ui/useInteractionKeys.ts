import { useEffect } from 'react';
import { bindInteractionKeys, type InteractionCommand } from '../game/input/interactionKeys';
import { useGameStore } from '../store/gameStore';

function runCommand(command: InteractionCommand): void {
  const game = useGameStore.getState();
  switch (command) {
    case 'interact':
      game.interact();
      break;
    case 'advance':
      game.advanceDialogue();
      break;
    case 'close':
      game.closeDialogue();
      break;
  }
}

/** Connects the interaction keys (E, Space, Enter, Escape) to the game store. */
export function useInteractionKeys(): void {
  useEffect(
    () => bindInteractionKeys(window, () => useGameStore.getState().dialogue !== null, runCommand),
    [],
  );
}
