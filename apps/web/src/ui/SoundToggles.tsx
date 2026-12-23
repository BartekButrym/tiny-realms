import type { MouseEvent } from 'react';
import { useAudioSettings } from '../audio/audioSettings';
import type { SoundCategory } from '../audio/sounds';
import { useTexts } from '../i18n/texts';

/** Two switches in the corner: effects with the ambience of the place, and the music (GDD 8.4). */
export function SoundToggles() {
  const sfx = useAudioSettings((state) => state.sfx);
  const music = useAudioSettings((state) => state.music);
  const words = useTexts().ui.sound;
  const toggle = useAudioSettings((state) => state.toggle);

  const onClick = (category: SoundCategory) => (event: MouseEvent<HTMLButtonElement>) => {
    toggle(category);
    // After a mouse click the focus would stay here, and Space would toggle again instead of
    // moving the dialogue on. A keyboard click (detail 0) keeps the focus where the user is.
    if (event.detail > 0) event.currentTarget.blur();
  };

  return (
    <div className="sound-toggles" role="group" aria-label={words.group}>
      <button type="button" className="sound-toggle" aria-pressed={sfx} onClick={onClick('sfx')}>
        {words.sfx}: {sfx ? words.on : words.off}
      </button>
      <button
        type="button"
        className="sound-toggle"
        aria-pressed={music}
        onClick={onClick('music')}
      >
        {words.music}: {music ? words.on : words.off}
      </button>
    </div>
  );
}
