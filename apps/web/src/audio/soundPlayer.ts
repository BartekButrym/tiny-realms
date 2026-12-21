import { Howl } from 'howler';
import { SOUNDS, type SoundCategory, type SoundId } from './sounds';

/**
 * Plays the sounds of `SOUNDS` through Howler (GDD 8.4). Files load on first use. Loops are
 * streamed (`html5`), so minutes of music are not decoded into memory; short effects use Web
 * Audio. Muting a category silences what is playing and what comes later.
 */
export type SoundPlayer = {
  readonly play: (id: SoundId) => void;
  /** Starts a looping sound unless it already plays. */
  readonly playLoop: (id: SoundId) => void;
  readonly setMuted: (category: SoundCategory, muted: boolean) => void;
  readonly unload: () => void;
};

export function createSoundPlayer(random: () => number = Math.random): SoundPlayer {
  const howls = new Map<string, Howl>();
  const muted: Record<SoundCategory, boolean> = { sfx: false, music: false };

  function howl(id: SoundId, file: string): Howl {
    const existing = howls.get(file);
    if (existing) return existing;
    const sound = SOUNDS[id];
    const loop = 'loop' in sound;
    const created = new Howl({
      src: [file],
      volume: sound.volume,
      loop,
      html5: loop,
      mute: muted[sound.category],
    });
    howls.set(file, created);
    return created;
  }

  function filesOf(id: SoundId): readonly string[] {
    return SOUNDS[id].files;
  }

  return {
    play: (id) => {
      if (muted[SOUNDS[id].category]) return;
      const files = filesOf(id);
      const file = files[Math.floor(random() * files.length)] ?? files[0];
      if (file) howl(id, file).play();
    },
    playLoop: (id) => {
      const [file] = filesOf(id);
      if (!file) return;
      const loop = howl(id, file);
      if (!loop.playing()) loop.play();
    },
    setMuted: (category, value) => {
      muted[category] = value;
      for (const sound of Object.values(SOUNDS)) {
        if (sound.category !== category) continue;
        for (const file of sound.files) howls.get(file)?.mute(value);
      }
    },
    unload: () => {
      for (const sound of howls.values()) sound.unload();
      howls.clear();
    },
  };
}
