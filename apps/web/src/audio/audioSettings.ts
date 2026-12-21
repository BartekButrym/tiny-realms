import { z } from 'zod';
import { create } from 'zustand';
import type { SoundCategory } from './sounds';

/**
 * The sound switches (GDD 8.4: mute effects and music separately). They are kept in
 * localStorage between visits; what is read back is external data, so it is validated and
 * anything unexpected falls back to the defaults.
 */
export const AUDIO_SETTINGS_KEY = 'tiny-realms.audio';

const AudioSettingsSchema = z.object({ sfx: z.boolean(), music: z.boolean() });
export type AudioSettings = z.infer<typeof AudioSettingsSchema>;

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = { sfx: true, music: true };

export function loadAudioSettings(storage: Pick<Storage, 'getItem'> | undefined): AudioSettings {
  try {
    const raw = storage?.getItem(AUDIO_SETTINGS_KEY);
    if (!raw) return DEFAULT_AUDIO_SETTINGS;
    const parsed = AudioSettingsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_AUDIO_SETTINGS;
  } catch {
    // Unreadable JSON or storage blocked by the browser.
    return DEFAULT_AUDIO_SETTINGS;
  }
}

function saveAudioSettings(settings: AudioSettings): void {
  try {
    globalThis.localStorage?.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage full or blocked: the switch still works for this visit.
  }
}

type AudioSettingsState = AudioSettings & {
  readonly toggle: (category: SoundCategory) => void;
};

export const useAudioSettings = create<AudioSettingsState>()((set, get) => ({
  ...loadAudioSettings(globalThis.localStorage),
  toggle: (category) => {
    const { sfx, music } = get();
    const next = { sfx, music, [category]: !get()[category] };
    set(next);
    saveAudioSettings(next);
  },
}));
