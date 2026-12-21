import { useEffect } from 'react';
import { useGameStore } from '../store/gameStore';
import { useAudioSettings } from './audioSettings';
import { soundsForChange } from './soundCues';
import { createSoundPlayer } from './soundPlayer';
import { FOOTSTEP_INTERVAL_MS } from './sounds';

/**
 * Connects the sounds to the game: the forest ambient and the theme (after the first key or
 * click, since browsers block audio before that), effects for what the store shows, footsteps
 * while the hero walks, and the mute switches. It only listens; it never changes game state.
 */
export function useGameAudio(): void {
  useEffect(() => {
    const player = createSoundPlayer();

    const applySettings = ({ sfx, music }: { sfx: boolean; music: boolean }) => {
      player.setMuted('sfx', !sfx);
      player.setMuted('music', !music);
    };
    applySettings(useAudioSettings.getState());
    const stopSettings = useAudioSettings.subscribe(applySettings);

    const startLoops = () => {
      player.playLoop('forestAmbient');
      player.playLoop('forestTheme');
      window.removeEventListener('keydown', startLoops);
      window.removeEventListener('pointerdown', startLoops);
    };
    window.addEventListener('keydown', startLoops);
    window.addEventListener('pointerdown', startLoops);

    let footsteps: number | undefined;
    const stopGame = useGameStore.subscribe((state, previous) => {
      for (const sound of soundsForChange(state, previous)) player.play(sound);
      const walking = state.player.moving;
      if (walking && footsteps === undefined) {
        player.play('footstep');
        footsteps = window.setInterval(() => player.play('footstep'), FOOTSTEP_INTERVAL_MS);
      } else if (!walking && footsteps !== undefined) {
        window.clearInterval(footsteps);
        footsteps = undefined;
      }
    });

    return () => {
      stopGame();
      stopSettings();
      window.clearInterval(footsteps);
      window.removeEventListener('keydown', startLoops);
      window.removeEventListener('pointerdown', startLoops);
      player.unload();
    };
  }, []);
}
