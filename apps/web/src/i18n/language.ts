import { LANGUAGES, LanguageSchema, type Language } from '@tiny-realms/shared';
import { create } from 'zustand';

/**
 * The language of the game. It belongs to the player, not to an adventure, so it is kept beside the
 * save. Until one is picked, the language of the browser decides.
 */
export const LANGUAGE_KEY = 'tiny-realms.language';

/** Each language by its own name, so that it is found whatever the game is in now. */
export const LANGUAGE_NAMES: Readonly<Record<Language, string>> = { en: 'English', pl: 'Polski' };

/** Polish for a Polish browser, English for everybody else. */
export function preferredLanguage(browser: string | undefined): Language {
  const [code] = (browser ?? '').toLowerCase().split('-');
  return LANGUAGES.find((language) => language === code) ?? 'en';
}

export function loadLanguage(
  storage: Pick<Storage, 'getItem'> | undefined,
  browser: string | undefined,
): Language {
  try {
    const saved = LanguageSchema.safeParse(storage?.getItem(LANGUAGE_KEY));
    if (saved.success) return saved.data;
  } catch {
    // Storage blocked by the browser.
  }
  return preferredLanguage(browser);
}

function saveLanguage(language: Language): void {
  try {
    globalThis.localStorage?.setItem(LANGUAGE_KEY, language);
  } catch {
    // Storage full or blocked: the choice still holds for this visit.
  }
}

type LanguageState = {
  readonly language: Language;
  readonly setLanguage: (language: Language) => void;
};

/** Outside a browser (tests in Node) there is nobody to ask, so it is English. */
const inBrowser = typeof window !== 'undefined';

export const useLanguage = create<LanguageState>()((set) => ({
  language: inBrowser ? loadLanguage(window.localStorage, window.navigator.language) : 'en',
  setLanguage: (language) => {
    set({ language });
    saveLanguage(language);
  },
}));
