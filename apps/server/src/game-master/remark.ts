import {
  GM_REMARK_LENGTH,
  type GameMasterRemarkRequest,
  type GameMasterRemarkResponse,
  type Language,
  type RemarkSubject,
} from '@tiny-realms/shared';
import { z } from 'zod';
import { unsupportedClaim } from './claims';
import { languageRules, polishNames } from './language';
import { describeCharacter, describeFacts, OUTCOME_TEXT, rules } from './prompt';
import { QUEST_TEXTS, REGION_TEXTS } from './world';

/** Mira's words on the way: a smaller prompt and a smaller reply than those of a conversation. */

/** The only thing the model may write. Like `AiTurnSchema`, the same for every request. */
export const AiRemarkSchema = z.strictObject({
  text: z
    .string()
    .trim()
    .min(1)
    .max(GM_REMARK_LENGTH)
    .describe('What Mira says, in the language of the story.'),
});

export const remarkSystemPrompt = (language: Language): string =>
  [
    rules(language),
    describeCharacter('mira'),
    `Your reply
- text: what Mira says to the hero while they walk on; plain text, one or two short sentences, at most ${GM_REMARK_LENGTH} characters. No numbers and no question that needs an answer.
- After a roll, say exactly how it went: a failure heals nothing.`,
    ...languageRules('mira', language),
  ].join('\n\n');

function describeSubject(about: RemarkSubject): string {
  switch (about.type) {
    case 'healing': {
      const herbs =
        about.attemptsLeft === 0
          ? 'Those were her last herbs: she can heal nobody before the next rest.'
          : 'She has herbs left for another try.';
      return `Mira has just tried to heal the hero. The engine rolled: ${OUTCOME_TEXT[about.outcome]}. ${herbs}`;
    }
    case 'region':
      return `They have just come to ${REGION_TEXTS[about.regionId]}, for the first time together.`;
    case 'quest':
      return `"${QUEST_TEXTS[about.questId].title}" has just got as far as the facts say.`;
    case 'wound':
      return about.canHeal
        ? 'The hero is badly hurt. Mira could heal them, if they ask for it.'
        : 'The hero is badly hurt, and Mira has no herbs left before the next rest.';
  }
}

export function buildRemarkPrompt({ about, context, language }: GameMasterRemarkRequest): string {
  const quests = context.quests.map(({ questId }) => questId);
  const items = context.hero.items.map(({ itemId }) => itemId);
  return [
    'Facts:',
    ...describeFacts('mira', context),
    ...polishNames(quests, items, language),
    '',
    'This moment:',
    describeSubject(about),
    'Mira says something about it.',
  ].join('\n');
}

export type RemarkReview =
  | { readonly ok: true; readonly response: GameMasterRemarkResponse }
  | { readonly ok: false; readonly issues: string };

/** The same last look at the words as in a conversation. */
export function reviewRemark(
  { text }: z.infer<typeof AiRemarkSchema>,
  { context, language }: GameMasterRemarkRequest,
  prompt: string,
): RemarkReview {
  const heard = context.quests.map(({ questId }) => questId);
  const claim = unsupportedClaim(
    [text],
    `${describeCharacter('mira')}\n${prompt}`,
    heard,
    language,
  );
  if (claim !== null) return { ok: false, issues: claim };
  return { ok: true, response: { source: 'ai', text } };
}
