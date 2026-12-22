import { useEffect } from 'react';
import {
  bindInteractionKeys,
  releaseClickedButtons,
  type InteractionCommand,
} from '../game/input/interactionKeys';
import { isCombatShown, screenShown, useGameStore } from '../store/gameStore';

function runCommand(command: InteractionCommand): void {
  const game = useGameStore.getState();
  if (typeof command === 'object') {
    game.chooseOption(command.choose);
    return;
  }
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
    case 'jump':
      game.jump();
      break;
  }
}

/** Connects the interaction keys (E, Space, Enter, Escape) to the game store. */
export function useInteractionKeys(): void {
  useEffect(
    () =>
      bindInteractionKeys(
        window,
        () => {
          // The dice and combat panels and the full screens take the same keys as a dialogue.
          const state = useGameStore.getState();
          return (
            state.dialogue !== null ||
            state.pendingRolls.length > 0 ||
            isCombatShown(state) ||
            screenShown(state) !== null
          );
        },
        runCommand,
      ),
    [],
  );
  useEffect(() => releaseClickedButtons(window), []);
}
