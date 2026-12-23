import { GM_EMOTIONS, GM_LIMITS, GM_SPEAKERS } from '@tiny-realms/shared';
import { z } from 'zod';

/** Longer than any key of an action (`actionKey`); an unknown one is refused by `reviewAiTurn`. */
const ActionKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .describe('Copied exactly from the allowed actions of this turn.');

/**
 * The structured reply the language model must produce. It is deliberately smaller than the
 * response the server sends: the model picks words and allowed actions, never numbers. There is no
 * field for HP, items, coins, quest status or dice; a reply that adds any key is rejected as a whole
 * (strict objects).
 *
 * The schema is the same for every turn. Vendors compile a schema before they first use it, so a
 * list of the actions of this turn in here would make nearly every turn slow. The actions are
 * checked against the request instead.
 */
export const AiTurnSchema = z.strictObject({
  speaker: z.enum(GM_SPEAKERS).describe('Who speaks: the NPC in this conversation or narrator.'),
  narration: z
    .string()
    .trim()
    .min(1)
    .max(GM_LIMITS.narration)
    .describe('What the speaker says or the narrator describes, in the language of the story.'),
  emotion: z.enum(GM_EMOTIONS).describe("The speaker's mood."),
  options: z
    .array(
      z.strictObject({
        label: z
          .string()
          .trim()
          .min(1)
          .max(GM_LIMITS.optionLabel)
          .describe('What the hero says or does, in the language of the story, first person.'),
        action: ActionKeySchema,
      }),
    )
    .max(GM_LIMITS.options)
    .describe('Replies offered to the player.'),
  proposedCheck: z
    .strictObject({
      action: ActionKeySchema,
      reason: z.string().trim().min(1).max(GM_LIMITS.checkReason),
    })
    .nullable()
    .describe('A check worth trying now, or null. The game decides the ability and DC.'),
});

export type AiTurn = z.infer<typeof AiTurnSchema>;

export type Validation<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly issues: string };

/** Validates untrusted model output. Never throws. */
export function validateReply<T>(schema: z.ZodType<T>, raw: unknown): Validation<T> {
  const result = schema.safeParse(raw);
  if (result.success) return { ok: true, value: result.data };
  return { ok: false, issues: z.prettifyError(result.error) };
}
