import type { GameState } from '@tiny-realms/engine';
import {
  GameMasterRemarkRequestSchema,
  type GameMasterRemarkRequest,
  type RemarkSubject,
} from '@tiny-realms/shared';
import { useLanguage } from '../../i18n/language';
import type { CommentSubject } from '../companion/commentary';
import type { HealingEvent } from '../companion/comments';
import { gameMasterFacts } from './facts';

/** The least time between two AI comments of Mira's own accord, in seconds of walking about. */
export const AI_COMMENT_PAUSE_SECONDS = 120;
/** How long her static words wait for those of the AI; the server gives up a little earlier. */
export const REMARK_CLIENT_TIMEOUT_MS = 4_000;

/** What she says about a roll of hers: the engine has made it, and the AI only finds the words. */
export function healingSubject({ check, attemptsLeft }: HealingEvent): RemarkSubject {
  return { type: 'healing', outcome: check.outcome, attemptsLeft };
}

/** Throws when the moment does not fit the contract; the caller then uses the static words. */
export function remarkRequest(
  about: RemarkSubject | CommentSubject,
  state: GameState,
): GameMasterRemarkRequest {
  const questId = about.type === 'quest' ? about.questId : undefined;
  const context = gameMasterFacts(state, 'mira', questId);
  return GameMasterRemarkRequestSchema.parse({
    language: useLanguage.getState().language,
    about,
    context,
  });
}
