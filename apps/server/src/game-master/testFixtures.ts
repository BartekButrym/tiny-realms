import {
  GameMasterTurnRequestSchema,
  type GameMasterContext,
  type GameMasterTurnRequest,
  type GameMasterTurnRequestInput,
  type QuestFact,
} from '@tiny-realms/shared';
import type { AiTurn } from './aiTurn';

/** The facts at the start of the adventure (web: `gameMasterFacts`), before any quest is known. */
export function startContext(overrides: Partial<GameMasterContext> = {}): GameMasterContext {
  return {
    quests: [],
    flags: [],
    hero: { hp: { current: 20, max: 20 }, coins: 0, items: [] },
    companion: 'unmet',
    disposition: null,
    availableActions: [],
    ...overrides,
  };
}

export function questFact(patch: Partial<QuestFact> = {}): QuestFact {
  return { questId: 'lost_amulet', status: 'active', approach: null, closed: [], ...patch };
}

const AMULET = { type: 'attempt_approach', questId: 'lost_amulet' } as const;

/** The goblin actions the engine allows while it is neutral and holds the amulet. */
export const GOBLIN_ACTIONS: GameMasterContext['availableActions'] = [
  {
    action: { ...AMULET, approachId: 'persuade_goblin' },
    check: { ability: 'charisma', difficultyClass: 12 },
  },
  {
    action: { ...AMULET, approachId: 'steal_amulet' },
    check: { ability: 'dexterity', difficultyClass: 13 },
  },
  { action: { type: 'start_combat', encounterId: 'goblin' } },
];
export const PERSUADE = 'attempt_approach:lost_amulet:persuade_goblin';
export const STEAL = 'attempt_approach:lost_amulet:steal_amulet';
export const FIGHT = 'start_combat:goblin';

export const goblinContext = (): GameMasterContext =>
  startContext({
    quests: [questFact()],
    disposition: 'neutral',
    availableActions: GOBLIN_ACTIONS,
  });

/** Builds a request the way the route would after parsing it. */
export function turnRequest(
  input: Partial<GameMasterTurnRequestInput> = {},
): GameMasterTurnRequest {
  return GameMasterTurnRequestSchema.parse({
    npcId: 'goblin',
    trigger: { type: 'talk' },
    context: goblinContext(),
    ...input,
  });
}

/** A well-formed model reply in a conversation with the goblin. */
export function goblinAiTurn(overrides: Partial<AiTurn> = {}): AiTurn {
  return {
    speaker: 'goblin',
    narration: 'Mine! Shiny is mine! What do you want, big human?',
    emotion: 'hostile',
    options: [
      { label: 'That amulet belongs to the ranger. Give it back.', action: PERSUADE },
      { label: 'I charge at it!', action: FIGHT },
      { label: 'I am leaving.', action: 'end_dialogue' },
    ],
    proposedCheck: { action: PERSUADE, reason: 'The goblin looks scared.' },
    ...overrides,
  };
}
