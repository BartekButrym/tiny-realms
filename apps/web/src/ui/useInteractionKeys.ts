import { useEffect } from 'react';
import { FLEE_KEY } from '../game/combat/combatView';
import {
  bindInteractionKeys,
  releaseClickedButtons,
  type InteractionCommand,
} from '../game/input/interactionKeys';
import { isBusy, useGameStore } from '../store/gameStore';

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
    case 'map':
      game.toggleMap();
      break;
    case 'journal':
      game.toggleJournal();
      break;
    case 'character':
      game.toggleCharacter();
      break;
    case 'talk_companion':
      game.talkToCompanion();
      break;
    case 'heal':
      game.healByCompanion();
      break;
    case 'flee':
      game.chooseInCombat(FLEE_KEY);
      break;
  }
}

/** Connects the interaction keys (E, Space, Enter, Escape, M, J, C, T, H, F) to the game store. */
export function useInteractionKeys(): void {
  useEffect(
    () =>
      bindInteractionKeys(
        window,
        // The panels, the full screens, the map, the journal and the character panel take the same keys as a dialogue.
        () => isBusy(useGameStore.getState()),
        runCommand,
      ),
    [],
  );
  useEffect(() => releaseClickedButtons(window), []);
}
