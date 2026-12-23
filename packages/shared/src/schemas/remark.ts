import { z } from 'zod';
import { LanguageSchema } from './language';
import { GameMasterContextSchema, GM_CHECK_OUTCOMES, GM_QUEST_IDS } from './gameMaster';

/**
 * What Mira says outside conversations: one short line about a roll of hers or about the way, with
 * nothing to answer and nothing to choose. Much smaller than a Game Master turn, and never waited for:
 * the browser has a static line for every one of these moments.
 */

export const GAME_MASTER_REMARK_ENDPOINT = '/api/game-master/remark';

export const GM_REGION_IDS = [
  'forgotten_forest',
  'birchford',
  'mirror_lake',
  'gloomfen',
  'greyridge',
] as const;
export type GameMasterRegionId = (typeof GM_REGION_IDS)[number];

/** It has to be read while walking on. */
export const GM_REMARK_LENGTH = 160;

/** What the remark is about; everything in it has already happened. */
export const RemarkSubjectSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('healing'),
    outcome: z.enum(GM_CHECK_OUTCOMES),
    attemptsLeft: z.int().min(0).max(20),
  }),
  z.strictObject({ type: z.literal('region'), regionId: z.enum(GM_REGION_IDS) }),
  z.strictObject({ type: z.literal('quest'), questId: z.enum(GM_QUEST_IDS) }),
  /** The hero has dropped below half of the HP; `canHeal`: Mira has attempts left. */
  z.strictObject({ type: z.literal('wound'), canHeal: z.boolean() }),
]);

export const GameMasterRemarkRequestSchema = z.strictObject({
  language: LanguageSchema.default('en'),
  about: RemarkSubjectSchema,
  context: GameMasterContextSchema.omit({ availableActions: true }),
});

export const GameMasterRemarkResponseSchema = z.discriminatedUnion('source', [
  z.strictObject({
    source: z.literal('ai'),
    text: z.string().trim().min(1).max(GM_REMARK_LENGTH),
  }),
  z.strictObject({ source: z.literal('fallback') }),
]);

export type RemarkSubject = z.infer<typeof RemarkSubjectSchema>;
export type GameMasterRemarkRequest = z.infer<typeof GameMasterRemarkRequestSchema>;
export type GameMasterRemarkResponse = z.infer<typeof GameMasterRemarkResponseSchema>;
