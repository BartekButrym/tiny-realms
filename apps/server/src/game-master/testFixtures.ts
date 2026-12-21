import {
  GameMasterTurnRequestSchema,
  type GameMasterContext,
  type GameMasterTurnRequest,
  type GameMasterTurnRequestInput,
} from '@tiny-realms/shared';
import type { AiTurn } from './aiTurn';

/** The state at the start of the adventure (engine: `createInitialGameState`). */
export function startContext(overrides: Partial<GameMasterContext> = {}): GameMasterContext {
  return {
    quest: { status: 'not_started' },
    player: {
      hp: { current: 20, max: 20 },
      stats: { strength: 2, dexterity: 2, charisma: 1, constitution: 2 },
      inventory: [],
      coins: 0,
    },
    goblin: { hp: { current: 9, max: 9 }, alive: true, hasAmulet: true, disposition: 'neutral' },
    inCombat: false,
    availableActions: [],
    ...overrides,
  };
}

/** The goblin actions the engine allows while he is neutral and holds the amulet. */
export const GOBLIN_ACTIONS: GameMasterContext['availableActions'] = [
  { action: 'persuade_goblin', check: { ability: 'charisma', difficultyClass: 12 } },
  { action: 'steal_amulet', check: { ability: 'dexterity', difficultyClass: 13 } },
  { action: 'start_combat' },
];

/** Builds a request the way the route would after parsing it. */
export function turnRequest(
  input: Partial<GameMasterTurnRequestInput> = {},
): GameMasterTurnRequest {
  return GameMasterTurnRequestSchema.parse({
    npcId: 'goblin',
    trigger: { type: 'talk' },
    context: startContext({ quest: { status: 'active' }, availableActions: GOBLIN_ACTIONS }),
    ...input,
  });
}

/** A well-formed model reply in a conversation with the goblin. */
export function goblinAiTurn(overrides: Partial<AiTurn> = {}): AiTurn {
  return {
    speaker: 'goblin',
    narration: 'Moje! Błyszczące jest moje! Czego chcesz, duży człowieku?',
    emotion: 'hostile',
    options: [
      { label: 'Ten amulet należy do leśniczego. Oddaj go.', action: 'persuade_goblin' },
      { label: 'Rzucam się na niego!', action: 'start_combat' },
      { label: 'Odchodzę.', action: 'end_dialogue' },
    ],
    proposedCheck: { action: 'persuade_goblin', reason: 'Goblin wygląda na przestraszonego.' },
    ...overrides,
  };
}
