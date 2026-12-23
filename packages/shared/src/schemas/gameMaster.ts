import { z } from 'zod';
import { LanguageSchema } from './language';

/**
 * Network contract of the AI Game Master (GDD 5, docs/EXPANSION.md section 14). The browser sends a
 * few facts from the engine state; the server answers with narration and options. Neither side lets
 * the Game Master change the state: options only name actions that the engine may later apply.
 *
 * The ids below mirror the engine's (`@tiny-realms/engine`); `tests/integration/contract.test.ts`
 * compares the two. What a character is like, or what a quest is about, is never sent: the server
 * knows that by id.
 */

export const GAME_MASTER_TURN_ENDPOINT = '/api/game-master/turn';

/** Characters the Game Master can voice in a conversation. */
export const GM_NPC_IDS = [
  'ranger',
  'goblin',
  'elder',
  'innkeeper',
  'blacksmith',
  'fisherman',
  'ghost',
  'mira',
] as const;
export const GM_SPEAKERS = [...GM_NPC_IDS, 'narrator'] as const;
export const GM_EMOTIONS = ['neutral', 'friendly', 'hostile', 'afraid'] as const;

/** Every quest with its approaches. */
export const GM_QUEST_APPROACHES = {
  lost_amulet: ['persuade_goblin', 'steal_amulet', 'fight_goblin'],
  broken_bridge: ['bring_timber', 'pay_masons', 'lift_stones'],
  crab_trouble: ['lure_crabs', 'fight_crabs'],
  lost_healer: ['sneak_past', 'heave_trunk', 'fight_mushrooms'],
  fen_lights: ['comfort_ghost', 'bury_medallion', 'fight_ghost'],
  silent_mine: ['collapse_shaft', 'treat_wound', 'fight_cyclops'],
} as const;

export type GameMasterQuestId = keyof typeof GM_QUEST_APPROACHES;
export type GameMasterApproachId<Id extends GameMasterQuestId = GameMasterQuestId> =
  (typeof GM_QUEST_APPROACHES)[Id][number];

export const GM_QUEST_IDS = Object.keys(GM_QUEST_APPROACHES) as [
  GameMasterQuestId,
  ...GameMasterQuestId[],
];
const GM_APPROACH_IDS = Object.values(GM_QUEST_APPROACHES).flat() as [
  GameMasterApproachId,
  ...GameMasterApproachId[],
];
/** A quest the hero has not heard of is never sent, so there is no `locked`. */
export const GM_QUEST_STATUSES = ['available', 'active', 'ready_to_turn_in', 'completed'] as const;
export const GM_WORLD_FLAGS = [
  'bridge_mended',
  'bridge_open',
  'crabs_gone',
  'mira_free',
  'ghost_at_rest',
  'mine_free',
  'mine_open',
] as const;
/** The fights a conversation can lead to. */
export const GM_ENCOUNTER_IDS = ['goblin', 'fen_ghost'] as const;
export const GM_REST_PLACES = ['camp', 'inn'] as const;

export const GM_ABILITIES = ['strength', 'dexterity', 'charisma', 'constitution'] as const;
export const GM_ITEM_IDS = [
  'ranger_amulet',
  'health_potion',
  'herbs',
  'timber',
  'medallion',
] as const;
export const GM_DISPOSITIONS = ['hostile', 'neutral', 'friendly'] as const;
export const GM_COMPANION_STATUSES = ['unmet', 'available', 'following', 'waiting'] as const;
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
  availableActions: 8,
  checkReason: 160,
} as const;

export type GameMasterNpcId = (typeof GM_NPC_IDS)[number];
export type GameMasterSpeaker = (typeof GM_SPEAKERS)[number];
export type GameMasterEmotion = (typeof GM_EMOTIONS)[number];
export type GameMasterWorldFlag = (typeof GM_WORLD_FLAGS)[number];
export type GameMasterItemId = (typeof GM_ITEM_IDS)[number];
export type GameMasterEncounterId = (typeof GM_ENCOUNTER_IDS)[number];

const IntSchema = z.int();
const HitPointsSchema = z
  .strictObject({ current: IntSchema.min(0), max: IntSchema.min(1) })
  .refine((hp) => hp.current <= hp.max, { message: 'current HP cannot exceed max HP' });
const DifficultyClassSchema = IntSchema.min(1).max(30);
const QuestIdSchema = z.enum(GM_QUEST_IDS);
const ApproachIdSchema = z.enum(GM_APPROACH_IDS);

const isApproachOf = (questId: GameMasterQuestId, approachId: string): boolean =>
  (GM_QUEST_APPROACHES[questId] as readonly string[]).includes(approachId);
const FOREIGN_APPROACH = { message: 'the approach belongs to another quest' };

const unique = (keys: readonly string[]): boolean => new Set(keys).size === keys.length;

/**
 * Engine actions an option may lead to. They have the shape of the engine's `GameAction`, so the
 * browser passes them on as they are.
 */
export const EngineActionSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('accept_quest'), questId: QuestIdSchema }),
  z.strictObject({ type: z.literal('turn_in_quest'), questId: QuestIdSchema }),
  z
    .strictObject({
      type: z.literal('attempt_approach'),
      questId: QuestIdSchema,
      approachId: ApproachIdSchema,
    })
    .refine(({ questId, approachId }) => isApproachOf(questId, approachId), FOREIGN_APPROACH),
  z.strictObject({ type: z.literal('start_combat'), encounterId: z.enum(GM_ENCOUNTER_IDS) }),
  z.strictObject({ type: z.literal('rest'), place: z.enum(GM_REST_PLACES) }),
  z.strictObject({ type: z.literal('recruit_companion') }),
  z.strictObject({ type: z.literal('dismiss_companion') }),
]);

/** Options that only steer the conversation and never reach the engine. */
export const GM_DIALOGUE_KEYS = ['continue_dialogue', 'end_dialogue'] as const;
export const DialogueActionSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('continue_dialogue') }),
  z.strictObject({ type: z.literal('end_dialogue') }),
]);

export type GameMasterEngineAction = z.infer<typeof EngineActionSchema>;
export type GameMasterDialogueAction = z.infer<typeof DialogueActionSchema>;
export type GameMasterAction = GameMasterEngineAction | GameMasterDialogueAction;

/** One word for an action, e.g. `attempt_approach:fen_lights:comfort_ghost`: what the model picks. */
export function actionKey(action: GameMasterAction): string {
  switch (action.type) {
    case 'accept_quest':
    case 'turn_in_quest':
      return `${action.type}:${action.questId}`;
    case 'attempt_approach':
      return `${action.type}:${action.questId}:${action.approachId}`;
    case 'start_combat':
      return `${action.type}:${action.encounterId}`;
    case 'rest':
      return `${action.type}:${action.place}`;
    default:
      return action.type;
  }
}

/** A d20 check the engine would roll for an action: everything in it comes from the rules. */
export const CheckSpecSchema = z.strictObject({
  ability: z.enum(GM_ABILITIES),
  difficultyClass: DifficultyClassSchema,
  /** What the companion adds to the roll. */
  assistBonus: IntSchema.min(1).max(10).optional(),
});

/** One action the engine allows right now, with its check when it has one. */
export const AvailableActionSchema = z.strictObject({
  action: EngineActionSchema,
  check: CheckSpecSchema.optional(),
});

/** What the character may know of a quest: how far it is and how it went, not its history. */
export const QuestFactSchema = z
  .strictObject({
    questId: QuestIdSchema,
    status: z.enum(GM_QUEST_STATUSES),
    /** The approach that worked, or null so far. */
    approach: ApproachIdSchema.nullable(),
    /** The approaches that have failed for good. */
    closed: z.array(ApproachIdSchema).max(GM_APPROACH_IDS.length),
  })
  .refine(
    ({ questId, approach, closed }) =>
      [...closed, ...(approach === null ? [] : [approach])].every((id) =>
        isApproachOf(questId, id),
      ),
    FOREIGN_APPROACH,
  );

/** The few facts the Game Master may see (GDD 5.5: only the necessary context). */
export const GameMasterContextSchema = z.strictObject({
  /** Only quests the hero has heard of and this character has something to say about. */
  quests: z
    .array(QuestFactSchema)
    .max(GM_QUEST_IDS.length)
    .refine((quests) => unique(quests.map(({ questId }) => questId)), {
      message: 'quests must not repeat a quest',
    }),
  /** World flags set by those quests. */
  flags: z.array(z.enum(GM_WORLD_FLAGS)).max(GM_WORLD_FLAGS.length),
  hero: z.strictObject({
    hp: HitPointsSchema,
    coins: IntSchema.min(0).max(100_000),
    items: z
      .array(z.strictObject({ itemId: z.enum(GM_ITEM_IDS), quantity: IntSchema.min(1).max(99) }))
      .max(GM_ITEM_IDS.length),
  }),
  companion: z.enum(GM_COMPANION_STATUSES),
  /** How the character feels about the hero; null for those the rules have no opinion on. */
  disposition: z.enum(GM_DISPOSITIONS).nullable(),
  /** Engine actions allowed in this conversation now; options are checked against this list. */
  availableActions: z
    .array(AvailableActionSchema)
    .max(GM_LIMITS.availableActions)
    .refine((actions) => unique(actions.map(({ action }) => actionKey(action))), {
      message: 'availableActions must not repeat an action',
    }),
});

/** The result of a check the engine has already rolled, for the Game Master to narrate. */
export const CheckResultSchema = z
  .strictObject({
    questId: QuestIdSchema,
    approachId: ApproachIdSchema,
    ability: z.enum(GM_ABILITIES),
    natural: IntSchema.min(1).max(20),
    modifierTotal: IntSchema.min(-30).max(30),
    total: IntSchema.min(-30).max(50),
    difficultyClass: DifficultyClassSchema,
    outcome: z.enum(GM_CHECK_OUTCOMES),
  })
  .refine(({ questId, approachId }) => isApproachOf(questId, approachId), FOREIGN_APPROACH);

export const DialogueLineSchema = z.strictObject({
  speaker: z.enum([...GM_SPEAKERS, 'player']),
  text: z.string().trim().min(1).max(GM_LIMITS.lineText),
});

const PlayerMessageSchema = z.string().trim().min(1).max(GM_LIMITS.playerMessage);

/** What starts a Game Master turn. */
export const GameMasterTriggerSchema = z.discriminatedUnion('type', [
  /** The player talks to the NPC; `playerMessage` is what the hero says (an option label). */
  z.strictObject({ type: z.literal('talk'), playerMessage: PlayerMessageSchema.optional() }),
  /** The engine applied an action without a check; the Game Master reacts to it. */
  z.strictObject({
    type: z.literal('action_result'),
    action: EngineActionSchema,
    playerMessage: PlayerMessageSchema,
  }),
  /** The engine resolved a check; the Game Master describes the consequence. */
  z.strictObject({ type: z.literal('check_result'), check: CheckResultSchema }),
]);

export const GameMasterTurnRequestSchema = z.strictObject({
  /** The language the player reads; the reply is written in it. */
  language: LanguageSchema.default('en'),
  npcId: z.enum(GM_NPC_IDS),
  trigger: GameMasterTriggerSchema,
  context: GameMasterContextSchema,
  /** The last few lines of the conversation, not the whole history (GDD 5.6). */
  recentLines: z.array(DialogueLineSchema).max(GM_LIMITS.recentLines).default([]),
});

export const GameMasterOptionSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9_-]{1,40}$/),
  label: z.string().trim().min(1).max(GM_LIMITS.optionLabel),
  action: z.union([DialogueActionSchema, EngineActionSchema]),
});

/** A check the Game Master suggests; the ability and DC are copied from the engine's context. */
export const ProposedCheckSchema = z
  .strictObject({
    questId: QuestIdSchema,
    approachId: ApproachIdSchema,
    ability: z.enum(GM_ABILITIES),
    difficultyClass: DifficultyClassSchema,
    reason: z.string().trim().min(1).max(GM_LIMITS.checkReason),
  })
  .refine(({ questId, approachId }) => isApproachOf(questId, approachId), FOREIGN_APPROACH);

/** A turn the AI wrote. */
export const GameMasterAiResponseSchema = z.strictObject({
  source: z.literal('ai'),
  speaker: z.enum(GM_SPEAKERS),
  narration: z.string().trim().min(1).max(GM_LIMITS.narration),
  emotion: z.enum(GM_EMOTIONS),
  options: z.array(GameMasterOptionSchema).min(1).max(GM_LIMITS.options),
  proposedCheck: ProposedCheckSchema.nullable(),
});

/** No AI turn, whatever the reason: the browser shows its own static conversation. */
export const FallbackResponseSchema = z.strictObject({ source: z.literal('fallback') });

export const GameMasterResponseSchema = z.discriminatedUnion('source', [
  GameMasterAiResponseSchema,
  FallbackResponseSchema,
]);

export type CheckSpec = z.infer<typeof CheckSpecSchema>;
export type AvailableAction = z.infer<typeof AvailableActionSchema>;
export type QuestFact = z.infer<typeof QuestFactSchema>;
export type GameMasterContext = z.infer<typeof GameMasterContextSchema>;
export type CheckResult = z.infer<typeof CheckResultSchema>;
export type DialogueLine = z.infer<typeof DialogueLineSchema>;
export type GameMasterTrigger = z.infer<typeof GameMasterTriggerSchema>;
export type GameMasterTurnRequest = z.infer<typeof GameMasterTurnRequestSchema>;
/** The request body as sent, before defaults are applied. */
export type GameMasterTurnRequestInput = z.input<typeof GameMasterTurnRequestSchema>;
export type GameMasterOption = z.infer<typeof GameMasterOptionSchema>;
export type ProposedCheck = z.infer<typeof ProposedCheckSchema>;
export type GameMasterAiResponse = z.infer<typeof GameMasterAiResponseSchema>;
export type GameMasterResponse = z.infer<typeof GameMasterResponseSchema>;
