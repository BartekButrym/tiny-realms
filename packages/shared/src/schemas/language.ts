import { z } from 'zod';

/** The languages the game can be played in; the Game Master writes in them too. */
export const LANGUAGES = ['en', 'pl'] as const;
export const LanguageSchema = z.enum(LANGUAGES);
export type Language = (typeof LANGUAGES)[number];
