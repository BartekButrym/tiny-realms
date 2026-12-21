import { z } from 'zod';

/**
 * Network contract of the AI Game Master (GDD 5). The browser sends a limited snapshot of the
 * engine state; the server answers with narration and options. Neither side lets the Game
 * Master change the state: options only name actions that the engine may later apply.
 *
 * The enums below mirror the engine's types (`@tiny-realms/engine`). The web client builds the
 * context from the engine state, so a mismatch shows up there as a type error.
 */

export const GAME_MASTER_TURN_ENDPOINT = '/api/game-master/turn';

/** Characters the Game Master can voice in a conversation. */
export const GM_NPC_IDS = ['ranger', 'goblin'] as const;
export const GM_SPEAKERS = ['ranger', 'goblin', 'narrator'] as const;
export const GM_EMOTIONS = ['neutral', 'friendly', 'hostile', 'afraid'] as const;

/** Engine actions an option may lead to (a subset of the engine's `GameAction` types). */
export const GM_ENGINE_ACTIONS = [
  'accept_quest',
  'return_amulet',
  'persuade_goblin',
  'steal_amulet',
  'start_combat',
] as const;
/** Options that only steer the conversation and never reach the engine. */
export const GM_DIALOGUE_ACTIONS = ['continue_dialogue', 'end_dialogue'] as const;
/** The allowlist of every action a Game Master option may carry. */
export const GM_ACTIONS = [...GM_DIALOGUE_ACTIONS, ...GM_ENGINE_ACTIONS] as const;
/** Engine actions that are resolved by an ability check. */
export const GM_CHECK_ACTIONS = ['persuade_goblin', 'steal_amulet'] as const;

export const GM_ABILITIES = ['strength', 'dexterity', 'charisma', 'constitution'] as const;
export const GM_QUEST_STATUSES = ['not_started', 'active', 'amulet_found', 'completed'] as const;
export const GM_ITEM_IDS = ['ranger_amulet', 'health_potion', 'herbs'] as const;
export const GM_GOBLIN_DISPOSITIONS = ['hostile', 'neutral', 'friendly'] as const;
export const GM_CHECK_OUTCOMES = [
  'critical_success',
  'success',
  'failure',
  'critical_failure',
] as const;

/** Input and output limits (GDD 5.6): short prompts, short answers. */
export const GM_LIMITS = {
  playerMessage: 280,
  recentLines: 6,
  lineText: 600,
  narration: 600,
  optionLabel: 80,
  options: 4,
  checkReason: 160,
} as const;

export type GameMasterNpcId = (typeof GM_NPC_IDS)[number];
export type GameMasterSpeaker = (typeof GM_SPEAKERS)[number];
export type GameMasterEmotion = (typeof GM_EMOTIONS)[number];
export type GameMasterEngineAction = (typeof GM_ENGINE_ACTIONS)[number];
export type GameMasterDialogueAction = (typeof GM_DIALOGUE_ACTIONS)[number];
export type GameMasterAction = (typeof GM_ACTIONS)[number];
export type GameMasterCheckAction = (typeof GM_CHECK_ACTIONS)[number];

const IntSchema = z.int();
const HitPointsSchema = z
  .strictObject({ current: IntSchema.min(0), max: IntSchema.min(1) })
  .refine((hp) => hp.current <= hp.max, { message: 'current HP cannot exceed max HP' });
const DifficultyClassSchema = IntSchema.min(1).max(30);

/** A d20 check the engine would roll for an action: the ability and the DC come from the rules. */
export const CheckSpecSchema = z.strictObject({
  ability: z.enum(GM_ABILITIES),
  difficultyClass: DifficultyClassSchema,
});

/** One action the engine allows right now, with its check when it has one. */
export const AvailableActionSchema = z.strictObject({
  action: z.enum(GM_ENGINE_ACTIONS),
  check: CheckSpecSchema.optional(),
});

/** The limited state snapshot the Game Master may see (GDD 5.5: only the necessary context). */
export const GameMasterContextSchema = z.strictObject({
  quest: z.strictObject({ status: z.enum(GM_QUEST_STATUSES) }),
  player: z.strictObject({
    hp: HitPointsSchema,
    stats: z.strictObject({
      strength: IntSchema.min(-10).max(10),
      dexterity: IntSchema.min(-10).max(10),
      charisma: IntSchema.min(-10).max(10),
      constitution: IntSchema.min(-10).max(10),
    }),
    inventory: z
      .array(z.strictObject({ itemId: z.enum(GM_ITEM_IDS), quantity: IntSchema.min(1).max(99) }))
      .max(GM_ITEM_IDS.length),
    coins: IntSchema.min(0).max(100_000),
  }),
  goblin: z.strictObject({
    hp: HitPointsSchema,
    alive: z.boolean(),
    hasAmulet: z.boolean(),
    disposition: z.enum(GM_GOBLIN_DISPOSITIONS),
  }),
  inCombat: z.boolean(),
  /** Engine actions allowed in this conversation now; options are filtered against this list. */
  availableActions: z
    .array(AvailableActionSchema)
    .max(GM_ENGINE_ACTIONS.length)
    .refine((actions) => new Set(actions.map((entry) => entry.action)).size === actions.length, {
      message: 'availableActions must not repeat an action',
    }),
});

/** The result of a check the engine has already rolled, for the Game Master to narrate. */
export const CheckResultSchema = z.strictObject({
  action: z.enum(GM_CHECK_ACTIONS),
  ability: z.enum(GM_ABILITIES),
  natural: IntSchema.min(1).max(20),
  modifierTotal: IntSchema.min(-30).max(30),
  total: IntSchema.min(-30).max(50),
  difficultyClass: DifficultyClassSchema,
  outcome: z.enum(GM_CHECK_OUTCOMES),
});

export const DialogueLineSchema = z.strictObject({
  speaker: z.enum([...GM_SPEAKERS, 'player']),
  text: z.string().trim().min(1).max(GM_LIMITS.lineText),
});

/** What starts a Game Master turn. */
export const GameMasterTriggerSchema = z.discriminatedUnion('type', [
  /** The player talks to the NPC; `playerMessage` is what the hero says (an option label). */
  z.strictObject({
    type: z.literal('talk'),
    playerMessage: z.string().trim().min(1).max(GM_LIMITS.playerMessage).optional(),
  }),
  /** The engine resolved a check; the Game Master describes the consequence. */
  z.strictObject({ type: z.literal('check_result'), check: CheckResultSchema }),
]);

export const GameMasterTurnRequestSchema = z.strictObject({
  npcId: z.enum(GM_NPC_IDS),
  trigger: GameMasterTriggerSchema,
  context: GameMasterContextSchema,
  /** The last few lines of the conversation, not the whole history (GDD 5.6). */
  recentLines: z.array(DialogueLineSchema).max(GM_LIMITS.recentLines).default([]),
});

export const GameMasterOptionSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9_-]{1,40}$/),
  label: z.string().trim().min(1).max(GM_LIMITS.optionLabel),
  action: z.enum(GM_ACTIONS),
});

/** A check the Game Master suggests; the ability and DC are copied from the engine's context. */
export const ProposedCheckSchema = z.strictObject({
  action: z.enum(GM_CHECK_ACTIONS),
  ability: z.enum(GM_ABILITIES),
  difficultyClass: DifficultyClassSchema,
  reason: z.string().trim().min(1).max(GM_LIMITS.checkReason),
});

/** The server's answer. `source` says whether the AI wrote it or the static fallback did. */
export const GameMasterResponseSchema = z.strictObject({
  source: z.enum(['ai', 'fallback']),
  speaker: z.enum(GM_SPEAKERS),
  narration: z.string().trim().min(1).max(GM_LIMITS.narration),
  emotion: z.enum(GM_EMOTIONS),
  options: z.array(GameMasterOptionSchema).min(1).max(GM_LIMITS.options),
  proposedCheck: ProposedCheckSchema.nullable(),
});

export type CheckSpec = z.infer<typeof CheckSpecSchema>;
export type AvailableAction = z.infer<typeof AvailableActionSchema>;
export type GameMasterContext = z.infer<typeof GameMasterContextSchema>;
export type CheckResult = z.infer<typeof CheckResultSchema>;
export type DialogueLine = z.infer<typeof DialogueLineSchema>;
export type GameMasterTrigger = z.infer<typeof GameMasterTriggerSchema>;
export type GameMasterTurnRequest = z.infer<typeof GameMasterTurnRequestSchema>;
/** The request body as sent, before defaults are applied. */
export type GameMasterTurnRequestInput = z.input<typeof GameMasterTurnRequestSchema>;
export type GameMasterOption = z.infer<typeof GameMasterOptionSchema>;
export type ProposedCheck = z.infer<typeof ProposedCheckSchema>;
export type GameMasterResponse = z.infer<typeof GameMasterResponseSchema>;
