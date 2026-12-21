import {
  GM_ACTIONS,
  GM_CHECK_ACTIONS,
  GM_EMOTIONS,
  GM_LIMITS,
  GM_SPEAKERS,
} from '@tiny-realms/shared';
import { z } from 'zod';

/**
 * The structured reply the language model must produce. It is deliberately smaller than the
 * response the server sends: the model picks words and allowlisted actions, never numbers.
 * There is no field for HP, items, coins, quest status or dice; a reply that adds any key is
 * rejected as a whole (strict objects), and so is an action outside the allowlist.
 */
export const AiTurnSchema = z.strictObject({
  speaker: z.enum(GM_SPEAKERS).describe('Who speaks: the NPC in this conversation or narrator.'),
  narration: z
    .string()
    .trim()
    .min(1)
    .max(GM_LIMITS.narration)
    .describe('What the speaker says or the narrator describes, in English.'),
  emotion: z.enum(GM_EMOTIONS).describe("The speaker's mood."),
  options: z
    .array(
      z.strictObject({
        label: z
          .string()
          .trim()
          .min(1)
          .max(GM_LIMITS.optionLabel)
          .describe('What the hero says or does, in English, first person.'),
        action: z.enum(GM_ACTIONS).describe('An action from the allowed list for this turn.'),
      }),
    )
    .max(GM_LIMITS.options)
    .describe('Replies offered to the player.'),
  proposedCheck: z
    .strictObject({
      action: z.enum(GM_CHECK_ACTIONS),
      reason: z.string().trim().min(1).max(GM_LIMITS.checkReason),
    })
    .nullable()
    .describe('A check worth trying now, or null. The game decides the ability and DC.'),
});

export type AiTurn = z.infer<typeof AiTurnSchema>;

export type AiTurnValidation =
  { readonly ok: true; readonly turn: AiTurn } | { readonly ok: false; readonly issues: string };

/** Validates untrusted model output. Never throws. */
export function validateAiTurn(raw: unknown): AiTurnValidation {
  const result = AiTurnSchema.safeParse(raw);
  if (result.success) return { ok: true, turn: result.data };
  return { ok: false, issues: z.prettifyError(result.error) };
}
