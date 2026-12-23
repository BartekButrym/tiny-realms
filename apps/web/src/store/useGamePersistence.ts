import { useEffect } from 'react';
import { toSavedGame, writeSave } from '../game/save/saveGame';
import { useGameStore, type GameStoreState } from './gameStore';

function save(state: GameStoreState): void {
  if (!state.started) return;
  const { position, facing } = state.player;
  writeSave(
    toSavedGame(
      state.rules,
      { ...position, facing },
      state.dismissedEnding,
      state.discoveredRegions,
      state.trackedQuest,
      state.commentary.regions,
    ),
  );
}

/**
 * Keeps the adventure in localStorage: after every change of the rules state (each action),
 * when the adventure starts or its ending is left, when a new region is found or another quest is
 * tracked, and when the page is hidden or closed (for the hero's latest position). It only reads the store; loading happens on the title screen.
 */
export function useGamePersistence(): void {
  useEffect(() => {
    const stop = useGameStore.subscribe((state, previous) => {
      if (
        state.rules !== previous.rules ||
        state.started !== previous.started ||
        state.dismissedEnding !== previous.dismissedEnding ||
        state.discoveredRegions !== previous.discoveredRegions ||
        state.trackedQuest !== previous.trackedQuest ||
        state.commentary.regions !== previous.commentary.regions
      ) {
        save(state);
      }
    });
    const saveNow = () => save(useGameStore.getState());
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') saveNow();
    };
    window.addEventListener('pagehide', saveNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      window.removeEventListener('pagehide', saveNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
}
