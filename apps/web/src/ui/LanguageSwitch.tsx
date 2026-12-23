import type { MouseEvent } from 'react';
import { LANGUAGES, type Language } from '@tiny-realms/shared';
import { LANGUAGE_NAMES, useLanguage } from '../i18n/language';
import { useTexts } from '../i18n/texts';

/** The languages of the game, each by its own name: on the title screen and in the corner. */
export function LanguageSwitch() {
  const current = useLanguage((state) => state.language);
  const setLanguage = useLanguage((state) => state.setLanguage);
  const words = useTexts().ui;

  const onClick = (language: Language) => (event: MouseEvent<HTMLButtonElement>) => {
    setLanguage(language);
    // As with the sound switches: after a mouse click Space belongs to the game again.
    if (event.detail > 0) event.currentTarget.blur();
  };

  return (
    <div className="sound-toggles language-switch" role="group" aria-label={words.language}>
      {LANGUAGES.map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          className="sound-toggle"
          aria-pressed={language === current}
          onClick={onClick(language)}
        >
          {LANGUAGE_NAMES[language]}
        </button>
      ))}
    </div>
  );
}
