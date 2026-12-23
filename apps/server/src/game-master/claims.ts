import { GM_QUEST_IDS, type GameMasterQuestId, type Language } from '@tiny-realms/shared';
import { QUEST_TEXTS } from './world';

/**
 * A last look at the words of a reply. They cannot change anything, but they could tell the player
 * something untrue: a reward that does not exist, or a quest the hero has not heard of. The rule is
 * the same for both: a reply may only name an amount, or a quest that was not sent, when the
 * character's profile or the prompt of the turn does.
 *
 * This catches names and numbers, not every way of hinting. The prompt is in English also when the
 * reply is not, so a word counts as known in either language.
 */
const ENGLISH_UNITS = 'gold|silver|coins?|xp|experience|hp|hit points?|health|damage';
/** With their endings: "10 monet", "50 punktów doświadczenia". */
const POLISH_UNITS =
  'złot\\p{L}*|srebr\\p{L}*|monet\\p{L}*|pd|pw|punkt\\p{L}*|zdrowi\\p{L}*|doświadczeni\\p{L}*|obraże\\p{L}*|poziom\\p{L}*';

const amounts = (units: string, before: string) =>
  new RegExp(`(\\d[\\d,. ]*)\\s*(?:${units})(?!\\p{L})|(?<!\\p{L})(?:${before})\\s*(\\d+)`, 'giu');
const AMOUNTS: Readonly<Record<Language, RegExp>> = {
  en: amounts(ENGLISH_UNITS, 'dc|level'),
  pl: amounts(`${ENGLISH_UNITS}|${POLISH_UNITS}`, 'dc|level|st|poziom\\p{L}*'),
};

const hasNumber = (text: string, number: string) =>
  new RegExp(`(?<!\\d)${number}(?!\\d)`).test(text);
const findWord = (text: string, word: string): string | null =>
  new RegExp(`(?<![\\p{L}])(?:${word})(?![\\p{L}])`, 'iu').exec(text)?.[0] ?? null;

/** What a reply claims without any support in `known`; `heard` are the quests the turn is about. */
export function unsupportedClaim(
  reply: readonly string[],
  known: string,
  heard: readonly GameMasterQuestId[],
  language: Language,
): string | null {
  const text = reply.join('\n');
  for (const match of text.matchAll(AMOUNTS[language])) {
    const number = (match[1] ?? match[2] ?? '').replace(/\D/g, '');
    if (!hasNumber(known, number)) return `made-up amount "${match[0].trim()}"`;
  }
  for (const id of GM_QUEST_IDS) {
    if (heard.includes(id)) continue;
    for (const { en, pl } of QUEST_TEXTS[id].spoilers) {
      const word = findWord(text, language === 'en' ? en : `${en}|${pl}`);
      if (word !== null && findWord(known, `${en}|${pl}`) === null) {
        return `"${word}" gives away the quest ${id}`;
      }
    }
  }
  return null;
}
