import type { Language } from '@tiny-realms/shared';
import { en, type Texts } from './en';
import { useLanguage } from './language';
import { pl } from './pl';

/** All the words of the game, by language. */
export const TEXTS: Readonly<Record<Language, Texts>> = { en, pl };

/** The words in the language of the game, for the pure functions that build what is shown. */
export const texts = (): Texts => TEXTS[useLanguage.getState().language];

/**
 * The same for a component, which is then rendered again when the language changes. A component that
 * shows words from anywhere (also through `texts`) has to call this.
 */
export const useTexts = (): Texts => TEXTS[useLanguage((state) => state.language)];
