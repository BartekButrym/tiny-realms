import type { EncounterId, EnemyDisposition, EnemyId } from '../enemy/types';
import type { CombatStartReason } from '../game/types';
import type { ItemId } from '../inventory/items';
import type { Ability } from '../stats/stats';

/**
 * Quests as data (docs/EXPANSION.md, section 8). A definition says what a quest needs and gives;
 * `QuestState` says how far the hero is. Names, texts and map positions belong to the web app.
 *
 * Ids are plain strings, so that tests can bring their own quests. Asking for one that does not
 * exist is a programmer error and throws.
 */
export type QuestId = string;
/** A lasting fact about the world, set by a quest and never taken back. */
export type WorldFlag = string;

/**
 * locked (its prerequisites are not completed) → available → active → ready_to_turn_in (every
 * objective is done) → completed. A quest goes back to active if a needed item is lost.
 */
export type QuestStatus = 'locked' | 'available' | 'active' | 'ready_to_turn_in' | 'completed';

/** One step of a quest. Its id is unique within the quest. */
export type QuestObjective = { readonly id: string } & (
  | /** Handed over to the giver when the quest is turned in. */
    { readonly type: 'have_item'; readonly itemId: ItemId; readonly quantity: number }
  | { readonly type: 'reach_place'; readonly placeId: string }
  | { readonly type: 'talk_to'; readonly characterId: string }
  | { readonly type: 'defeat'; readonly enemyId: EnemyId; readonly quantity: number }
  | { readonly type: 'flag'; readonly flag: WorldFlag }
);

/** The ability check an action is resolved by, as the UI and the Game Master show it. */
export type ActionCheck = {
  readonly ability: Ability;
  readonly difficultyClass: number;
  /** What the companion adds to the roll; left out when she does not help. */
  readonly assistBonus?: number;
};

/** What the hero gives up for an approach, all at once. */
export type ApproachCost = {
  readonly coins?: number;
  readonly items?: readonly { readonly itemId: ItemId; readonly quantity: number }[];
};

/** What has to be true to try an approach. */
export type ApproachRequirement =
  | {
      readonly type: 'enemy_holds_item';
      readonly enemyId: EnemyId;
      readonly itemId: ItemId;
    }
  | { readonly type: 'enemy_not_hostile'; readonly enemyId: EnemyId }
  | { readonly type: 'companion_follows' };

/** What an approach changes. The reducer applies the effects in order. */
export type ApproachEffect =
  | {
      readonly type: 'enemy_disposition';
      readonly enemyId: EnemyId;
      readonly to: EnemyDisposition;
    }
  /** The item goes from the enemy to the hero. */
  | { readonly type: 'take_from_enemy'; readonly enemyId: EnemyId; readonly itemId: ItemId }
  | {
      readonly type: 'start_combat';
      readonly encounterId: EncounterId;
      readonly reason: CombatStartReason;
    }
  | { readonly type: 'set_flag'; readonly flag: WorldFlag }
  /** The approach itself cannot be tried again. */
  | { readonly type: 'close_approach' };

/** A way to get a quest done by one ability check. */
export type CheckApproach = {
  readonly id: string;
  readonly type: 'check';
  readonly check: { readonly ability: Ability; readonly difficultyClass: number };
  /** The companion at the hero's side adds her bonus to the roll. */
  readonly companionAssists?: true;
  /** Instead of the usual DC while the companion is at the hero's side. */
  readonly difficultyClassWithCompanion?: number;
  /** Used up by trying, whatever the roll. */
  readonly cost?: ApproachCost;
  readonly requires: readonly ApproachRequirement[];
  readonly onSuccess: readonly ApproachEffect[];
  readonly onFailure: readonly ApproachEffect[];
  readonly onCriticalFailure: readonly ApproachEffect[];
};

/** A way without dice: whoever can pay for it, if it costs anything, gets it done. */
export type CostApproach = {
  readonly id: string;
  readonly type: 'cost';
  readonly cost: ApproachCost;
  readonly requires: readonly ApproachRequirement[];
  readonly onSuccess: readonly ApproachEffect[];
};

/** Beating everybody of an encounter; the fight itself is started by `start_combat`. */
export type CombatApproach = {
  readonly id: string;
  readonly type: 'combat';
  readonly encounterId: EncounterId;
  readonly onSuccess: readonly ApproachEffect[];
};

export type QuestApproach = CheckApproach | CostApproach | CombatApproach;

export type PickupId = string;

/**
 * A quest item lying in the world, one of its kind. It is there until it is taken or the quest has
 * been solved. Where it lies belongs to the web app.
 */
export type QuestPickup = { readonly id: PickupId; readonly itemId: ItemId };

export type QuestDefinition = {
  readonly id: QuestId;
  /** The character who gives the quest and takes it back. */
  readonly giver: string;
  /** The hero knows of the quest from the start; otherwise the giver has to tell. */
  readonly knownFromStart: boolean;
  /** Quests to complete before this one can be accepted. */
  readonly prerequisites: readonly QuestId[];
  /** In the order they are shown and done; at least one. */
  readonly objectives: readonly [QuestObjective, ...QuestObjective[]];
  readonly approaches: readonly QuestApproach[];
  /** What the hero can find for it. What is left of these items in the bag goes on completion. */
  readonly pickups: readonly QuestPickup[];
  readonly rewards: { readonly coins: number; readonly xp: number };
  /** World flags set on completion. */
  readonly setsFlags: readonly WorldFlag[];
};

/** Quests by id, in the order the journal lists them. */
export type QuestCatalog = Readonly<Record<QuestId, QuestDefinition>>;

export type QuestState = {
  readonly status: QuestStatus;
  /** The hero has heard of the quest, so the journal may show it. */
  readonly known: boolean;
  /** How far each objective is, by its id; it is done at `objectiveTarget`. */
  readonly progress: Readonly<Record<string, number>>;
  /** The approach that worked, or null so far. Kept from before the quest was accepted. */
  readonly approach: string | null;
  /** The approaches that have failed for good. */
  readonly closed: readonly string[];
};

/** The part of the game state that belongs to the quests. */
export type QuestLog = {
  readonly quests: Readonly<Record<QuestId, QuestState>>;
  readonly flags: readonly WorldFlag[];
  /** The pickups the hero has taken from the ground. */
  readonly taken: readonly PickupId[];
};

/** What quests report; part of `GameEvent`. */
export type QuestEvent =
  | {
      readonly type: 'quest_status_changed';
      readonly questId: QuestId;
      readonly from: QuestStatus;
      readonly to: QuestStatus;
    }
  /** An active quest moved on without changing its status. */
  | {
      readonly type: 'quest_objective_progressed';
      readonly questId: QuestId;
      readonly objectiveId: string;
      readonly current: number;
      readonly required: number;
    };
