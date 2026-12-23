import {
  actionKey,
  GM_LIMITS,
  type AvailableAction,
  type GameMasterAction,
  type GameMasterAiResponse,
  type GameMasterNpcId,
  type GameMasterOption,
  type GameMasterSpeaker,
  type GameMasterTurnRequest,
  type Language,
  type ProposedCheck,
} from '@tiny-realms/shared';
import type { AiTurn } from './aiTurn';
import { unsupportedClaim } from './claims';
import { describeCharacter } from './prompt';

/** Label of the exit option the server adds when a turn has none. */
export const END_DIALOGUE_LABELS: Readonly<Record<Language, string>> = {
  en: 'End the conversation.',
  pl: 'Zakończ rozmowę.',
};

const CONTINUE = { type: 'continue_dialogue' } as const;
const END = { type: 'end_dialogue' } as const;

/** Who may speak in a conversation with `npcId`: that NPC or the narrator, nobody else. */
export function isSpeakerAllowed(speaker: GameMasterSpeaker, npcId: GameMasterNpcId): boolean {
  return speaker === 'narrator' || speaker === npcId;
}

/**
 * The action a key stands for, or null when it is not on the list of this turn. The model never
 * makes up an action: it only picks one the request has.
 */
export function pickAction(
  key: string,
  available: readonly AvailableAction[],
): GameMasterAction | null {
  if (key === CONTINUE.type) return CONTINUE;
  if (key === END.type) return END;
  return available.find(({ action }) => actionKey(action) === key)?.action ?? null;
}

type DraftOption = { readonly label: string; readonly action: GameMasterAction };

/**
 * At most one option per engine action, and always a way out of the conversation, so the player
 * can never get stuck on a bad reply.
 */
export function arrangeOptions(
  options: readonly DraftOption[],
  language: Language,
): GameMasterOption[] {
  const seen = new Set<string>();
  const kept = options.filter(({ action }) => {
    if (action.type === 'continue_dialogue' || action.type === 'end_dialogue') return true;
    const key = actionKey(action);
    return !seen.has(key) && seen.add(key);
  });
  if (!kept.some(({ action }) => action.type === 'end_dialogue')) {
    kept.splice(GM_LIMITS.options - 1);
    kept.push({ label: END_DIALOGUE_LABELS[language], action: END });
  }
  return kept.map(({ label, action }, index) => ({
    id: `${index + 1}-${action.type}`.replaceAll('_', '-'),
    label,
    action,
  }));
}

/** The ability and DC of a proposal are the engine's: the Game Master cannot set the difficulty. */
function resolveCheck(
  { action: key, reason }: NonNullable<AiTurn['proposedCheck']>,
  available: readonly AvailableAction[],
): ProposedCheck | null {
  const entry = available.find(({ action }) => actionKey(action) === key);
  if (!entry?.check || entry.action.type !== 'attempt_approach') return null;
  const { questId, approachId } = entry.action;
  const { ability, difficultyClass } = entry.check;
  return { questId, approachId, ability, difficultyClass, reason };
}

export type AiTurnReview =
  | { readonly ok: true; readonly response: GameMasterAiResponse }
  | { readonly ok: false; readonly issues: string };

/**
 * Checks a schema-valid AI turn against the conversation. The wrong speaker, an action that is not
 * on the list, or a claim the prompt does not support rejects the reply as a whole.
 */
export function reviewAiTurn(
  turn: AiTurn,
  request: GameMasterTurnRequest,
  prompt: string,
): AiTurnReview {
  const reject = (issues: string) => ({ ok: false, issues }) as const;
  const { npcId, language } = request;
  const { availableActions } = request.context;
  if (!isSpeakerAllowed(turn.speaker, npcId)) {
    return reject(`speaker "${turn.speaker}" cannot talk in a conversation with ${npcId}`);
  }

  const options: DraftOption[] = [];
  for (const { label, action: key } of turn.options) {
    const action = pickAction(key, availableActions);
    if (action === null) return reject(`action "${key}" is not allowed in this turn`);
    options.push({ label, action });
  }

  const proposed = turn.proposedCheck;
  const proposedCheck = proposed && resolveCheck(proposed, availableActions);
  if (proposed && !proposedCheck) {
    return reject(`"${proposed.action}" is not a check of this turn`);
  }

  const words = [turn.narration, proposed?.reason ?? '', ...options.map(({ label }) => label)];
  const heard = request.context.quests.map(({ questId }) => questId);
  const claim = unsupportedClaim(words, `${describeCharacter(npcId)}\n${prompt}`, heard, language);
  if (claim !== null) return reject(claim);

  return {
    ok: true,
    response: {
      source: 'ai',
      speaker: turn.speaker,
      narration: turn.narration,
      emotion: turn.emotion,
      options: arrangeOptions(options, language),
      proposedCheck,
    },
  };
}
