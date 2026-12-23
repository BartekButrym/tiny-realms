import { Howl } from 'howler';
import { SOUNDS, type SoundCategory, type SoundId } from './sounds';

/**
 * Plays the sounds of `SOUNDS` through Howler (GDD 8.4). Files load on first use. Long loops are
 * streamed (`html5`), so minutes of music are not decoded into memory; everything else uses Web
 * Audio. Muting a category silences what is playing and what comes later.
 */
export type SoundPlayer = {
  readonly play: (id: SoundId) => void;
  /** Starts a looping sound unless it already plays. */
  readonly playLoop: (id: SoundId) => void;
  /**
   * How loud a loop is, from 0 to 1 of its volume. It loads and starts with the first level above 0, and
   * pauses at 0.
   */
  readonly setLevel: (id: SoundId, level: number) => void;
  readonly setMuted: (category: SoundCategory, muted: boolean) => void;
  readonly unload: () => void;
};

export function createSoundPlayer(random: () => number = Math.random): SoundPlayer {
  const howls = new Map<string, Howl>();
  const muted: Record<SoundCategory, boolean> = { sfx: false, music: false };
  /** The loops that `setLevel` has started. Howler does not count one that still loads as playing. */
  const sounding = new Set<SoundId>();

  function howl(id: SoundId, file: string, level = 1): Howl {
    const existing = howls.get(file);
    if (existing) return existing;
    const sound = SOUNDS[id];
    const loop = 'loop' in sound;
    const created = new Howl({
      src: [file],
      volume: sound.volume * level,
      loop,
      html5: 'streamed' in sound,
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
    setLevel: (id, level) => {
      const [file] = filesOf(id);
      if (!file || (level <= 0 && !sounding.has(id))) return;
      const loop = howl(id, file, level);
      loop.volume(SOUNDS[id].volume * level);
      if (level <= 0) {
        loop.pause();
        sounding.delete(id);
      } else if (!sounding.has(id)) {
        loop.play();
        sounding.add(id);
      }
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
      sounding.clear();
    },
  };
}
