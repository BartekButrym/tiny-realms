import {
  GM_DIALOGUE_ACTIONS,
  GM_LIMITS,
  type GameMasterAction,
  type GameMasterContext,
  type GameMasterNpcId,
  type GameMasterOption,
  type GameMasterResponse,
  type GameMasterSpeaker,
  type GameMasterTurnRequest,
  type ProposedCheck,
} from '@tiny-realms/shared';
import type { AiTurn } from './aiTurn';

/** Label of the exit option the server adds when a turn has none. */
export const END_DIALOGUE_LABEL = 'End the conversation.';

export type DraftOption = { readonly label: string; readonly action: GameMasterAction };
export type DraftCheck = { readonly action: ProposedCheck['action']; readonly reason: string };

/** The content of a turn before the allowlist is applied, from the AI or from the fallback. */
export type DraftTurn = {
  readonly speaker: GameMasterSpeaker;
  readonly narration: string;
  readonly emotion: GameMasterResponse['emotion'];
  readonly options: readonly DraftOption[];
  readonly proposedCheck: DraftCheck | null;
};

const DIALOGUE_ACTIONS: ReadonlySet<GameMasterAction> = new Set(GM_DIALOGUE_ACTIONS);

/** Whether an option's action may be offered now: dialogue steering always, engine actions only when allowed. */
export function isActionAvailable(action: GameMasterAction, context: GameMasterContext): boolean {
  if (DIALOGUE_ACTIONS.has(action)) return true;
  return context.availableActions.some((entry) => entry.action === action);
}

/** Who may speak in a conversation with `npcId`: that NPC or the narrator, never the other NPC. */
export function isSpeakerAllowed(speaker: GameMasterSpeaker, npcId: GameMasterNpcId): boolean {
  return speaker === 'narrator' || speaker === npcId;
}

/**
 * Keeps only options the engine allows now, at most one per engine action, and always leaves a
 * way out of the conversation, so the player can never get stuck on a bad reply.
 */
export function filterOptions(
  options: readonly DraftOption[],
  context: GameMasterContext,
): GameMasterOption[] {
  const seenEngineActions = new Set<GameMasterAction>();
  const kept: DraftOption[] = [];
  for (const option of options) {
    if (!isActionAvailable(option.action, context)) continue;
    if (!DIALOGUE_ACTIONS.has(option.action)) {
      if (seenEngineActions.has(option.action)) continue;
      seenEngineActions.add(option.action);
    }
    kept.push(option);
  }
  if (!kept.some((option) => option.action === 'end_dialogue')) {
    kept.splice(GM_LIMITS.options - 1);
    kept.push({ label: END_DIALOGUE_LABEL, action: 'end_dialogue' });
  }
  return kept.slice(0, GM_LIMITS.options).map((option, index) => ({
    id: `${index + 1}-${option.action}`.replaceAll('_', '-'),
    label: option.label,
    action: option.action,
  }));
}

/**
 * A check proposal survives only when the engine offers that action with a check now. Its
 * ability and DC are copied from the engine's context: the Game Master cannot set the difficulty.
 */
export function resolveProposedCheck(
  draft: DraftCheck | null,
  context: GameMasterContext,
): ProposedCheck | null {
  if (draft === null) return null;
  const check = context.availableActions.find((entry) => entry.action === draft.action)?.check;
  if (check === undefined) return null;
  return {
    action: draft.action,
    ability: check.ability,
    difficultyClass: check.difficultyClass,
    reason: draft.reason,
  };
}

/** Applies the allowlist to a draft turn and produces the response sent to the browser. */
export function finalizeTurn(
  draft: DraftTurn,
  request: GameMasterTurnRequest,
  source: GameMasterResponse['source'],
): GameMasterResponse {
  return {
    source,
    speaker: draft.speaker,
    narration: draft.narration,
    emotion: draft.emotion,
    options: filterOptions(draft.options, request.context),
    proposedCheck: resolveProposedCheck(draft.proposedCheck, request.context),
  };
}

export type AiTurnReview =
  | { readonly ok: true; readonly response: GameMasterResponse }
  | { readonly ok: false; readonly issues: string };

/**
 * Checks a schema-valid AI turn against the conversation. A reply voiced by the wrong character
 * is rejected as a whole; options and checks the engine does not allow are dropped.
 */
export function reviewAiTurn(turn: AiTurn, request: GameMasterTurnRequest): AiTurnReview {
  if (!isSpeakerAllowed(turn.speaker, request.npcId)) {
    return {
      ok: false,
      issues: `speaker "${turn.speaker}" cannot talk in a conversation with ${request.npcId}`,
    };
  }
  return { ok: true, response: finalizeTurn(turn, request, 'ai') };
}
