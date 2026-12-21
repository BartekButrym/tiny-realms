import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AUDIO_SETTINGS_KEY,
  DEFAULT_AUDIO_SETTINGS,
  loadAudioSettings,
  useAudioSettings,
} from './audioSettings';

const storage = (value: string | null) => ({ getItem: () => value });

describe('loadAudioSettings', () => {
  it('reads saved switches', () => {
    expect(loadAudioSettings(storage('{"sfx":false,"music":true}'))).toEqual({
      sfx: false,
      music: true,
    });
  });

  it('falls back to the defaults for missing, broken or unexpected data', () => {
    expect(loadAudioSettings(storage(null))).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(loadAudioSettings(storage('{not json'))).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(loadAudioSettings(storage('{"sfx":"off"}'))).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(loadAudioSettings(undefined)).toEqual(DEFAULT_AUDIO_SETTINGS);
  });
});

describe('useAudioSettings', () => {
  const initial = useAudioSettings.getState();
  beforeEach(() => {
    localStorage.clear();
    useAudioSettings.setState(initial, true);
  });
  afterEach(() => localStorage.clear());

  it('toggles one category and remembers it', () => {
    useAudioSettings.getState().toggle('music');
    expect(useAudioSettings.getState()).toMatchObject({ sfx: true, music: false });
    expect(JSON.parse(localStorage.getItem(AUDIO_SETTINGS_KEY) ?? '')).toEqual({
      sfx: true,
      music: false,
    });
  });
});
