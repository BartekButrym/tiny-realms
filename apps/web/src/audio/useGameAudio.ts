import { useEffect } from 'react';
import { useGameStore } from '../store/gameStore';
import { SILENCE, ambienceAt, approachLevels } from './ambience';
import { useAudioSettings } from './audioSettings';
import { soundsForChange } from './soundCues';
import { createSoundPlayer } from './soundPlayer';
import { FOOTSTEP_INTERVAL_MS, SPRINT_FOOTSTEP_INTERVAL_MS, type AmbienceId } from './sounds';

/** How often the ambience follows the hero, in milliseconds. */
const AMBIENCE_INTERVAL_MS = 100;

/**
 * Connects the sounds to the game: the ambience of the place and the theme (after the first key or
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

    let levels = SILENCE;
    const followPlace = () => {
      const target = ambienceAt(useGameStore.getState().player.position);
      const next = approachLevels(levels, target, AMBIENCE_INTERVAL_MS / 1000);
      if (next === levels) return;
      for (const id of Object.keys(next) as AmbienceId[]) {
        if (next[id] !== levels[id]) player.setLevel(id, next[id]);
      }
      levels = next;
    };
    let ambience: number | undefined;

    const startLoops = () => {
      ambience = window.setInterval(followPlace, AMBIENCE_INTERVAL_MS);
      player.playLoop('forestTheme');
      window.removeEventListener('keydown', startLoops);
      window.removeEventListener('pointerdown', startLoops);
    };
    window.addEventListener('keydown', startLoops);
    window.addEventListener('pointerdown', startLoops);

    let footsteps: number | undefined;
    /** Time between the footsteps being played; 0 while the hero stands. */
    let pace = 0;
    const stopGame = useGameStore.subscribe((state, previous) => {
      for (const sound of soundsForChange(state, previous)) player.play(sound);
      const { moving, sprinting } = state.player;
      // Silent in the air; starting again plays a step at once, which is the landing.
      const running = sprinting ? SPRINT_FOOTSTEP_INTERVAL_MS : FOOTSTEP_INTERVAL_MS;
      const nextPace = moving && !state.jumping ? running : 0;
      if (nextPace === pace) return;
      window.clearInterval(footsteps);
      if (pace === 0) player.play('footstep');
      pace = nextPace;
      footsteps = pace ? window.setInterval(() => player.play('footstep'), pace) : undefined;
    });

    return () => {
      stopGame();
      stopSettings();
      window.clearInterval(footsteps);
      window.clearInterval(ambience);
      window.removeEventListener('keydown', startLoops);
      window.removeEventListener('pointerdown', startLoops);
      player.unload();
    };
  }, []);
}
