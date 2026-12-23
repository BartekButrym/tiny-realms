import { GM_QUEST_IDS, type GameMasterQuestId } from '@tiny-realms/shared';
import { QUEST_TEXTS } from './world';

/**
 * A last look at the words of a reply. They cannot change anything, but they could tell the player
 * something untrue: a reward that does not exist, or a quest the hero has not heard of. The rule is
 * the same for both: a reply may only name an amount, or a quest that was not sent, when the character's profile or the
 * prompt of the turn does.
 *
 * This catches names and numbers, not every way of hinting.
 */
const AMOUNTS =
  /(\d[\d,. ]*)\s*(?:gold|silver|coins?|xp|experience|hp|hit points?|health|damage)\b|\b(?:dc|level)\s*(\d+)/gi;

const hasNumber = (text: string, number: string) =>
  new RegExp(`(?<!\\d)${number}(?!\\d)`).test(text);
const hasWord = (text: string, word: string) =>
  new RegExp(`(?<![\\p{L}])${word}(?![\\p{L}])`, 'iu').test(text);

/** What a reply claims without any support in `known`; `heard` are the quests the turn is about. */
export function unsupportedClaim(
  reply: readonly string[],
  known: string,
  heard: readonly GameMasterQuestId[],
): string | null {
  const text = reply.join('\n');
  for (const match of text.matchAll(AMOUNTS)) {
    const number = (match[1] ?? match[2] ?? '').replace(/\D/g, '');
    if (!hasNumber(known, number)) return `made-up amount "${match[0].trim()}"`;
  }
  for (const id of GM_QUEST_IDS) {
    if (heard.includes(id)) continue;
    const word = QUEST_TEXTS[id].spoilers.find((w) => hasWord(text, w) && !hasWord(known, w));
    if (word !== undefined) return `"${word}" gives away the quest ${id}`;
  }
  return null;
}
