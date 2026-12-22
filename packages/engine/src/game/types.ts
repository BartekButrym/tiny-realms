import type { AbilityCheckResult } from '../checks/checks';
import type { AttackResult, DamageResult } from '../combat/combat';
import type { HitPoints } from '../hp/hp';
import type { Inventory } from '../inventory/inventory';
import type { ItemId } from '../inventory/items';
import type { ChestState, Loot } from '../loot/loot';
import type { QuestEvent, QuestId, QuestLog, WorldFlag } from '../quest/types';
import type { Ability, Stats } from '../stats/stats';

export type GoblinDisposition = 'hostile' | 'neutral' | 'friendly';

export type PlayerState = {
  readonly hp: HitPoints;
  readonly stats: Stats;
  /** Experience in total; it never goes down. */
  readonly xp: number;
  /** Follows from `xp`. */
  readonly level: number;
  /** Ability points the player has not spent yet. */
  readonly unspentPoints: number;
  readonly inventory: Inventory;
  readonly coins: number;
};

export type GoblinState = {
  readonly hp: HitPoints;
  readonly alive: boolean;
  readonly hasAmulet: boolean;
  readonly disposition: GoblinDisposition;
};

/** An ongoing fight with the goblin; `round` is the number of the next round. */
export type CombatState = { readonly round: number };

/**
 * Authoritative rules state of one adventure. Only `applyAction` produces new versions;
 * UI state (open dialogue, hints, animations) lives elsewhere.
 * The game is over when the player has 0 HP; the fight is on while `combat` is not null.
 */
export type GameState = QuestLog & {
  readonly player: PlayerState;
  readonly goblin: GoblinState;
  readonly chest: ChestState;
  readonly combat: CombatState | null;
};

/**
 * Everything the player can do that the rules care about. Quests are named by id; the ids of the
 * goblin approaches match the Game Master's allowlist (GDD 5.4).
 */
export type GameAction =
  /** Agree to help the giver of a quest. */
  | { readonly type: 'accept_quest'; readonly questId: QuestId }
  /** Try to get a quest done by an ability check, also before it was accepted. */
  | {
      readonly type: 'attempt_approach';
      readonly questId: QuestId;
      readonly approachId: string;
    }
  /** Back at the giver with everything done: hands the items over and brings the reward. */
  | { readonly type: 'turn_in_quest'; readonly questId: QuestId }
  /** The hero starts a talk, or arrives somewhere. The map belongs to the web app. */
  | { readonly type: 'talk_to'; readonly characterId: string }
  | { readonly type: 'reach_place'; readonly placeId: string }
  | { readonly type: 'open_chest' }
  | { readonly type: 'start_combat' }
  /** Combat round actions. */
  | { readonly type: 'attack' }
  | { readonly type: 'flee' }
  | { readonly type: 'use_item'; readonly itemId: ItemId }
  /** Raise an ability by 1 for a point gained with a level. There is no taking it back. */
  | { readonly type: 'spend_ability_point'; readonly ability: Ability };

export type GameActionType = GameAction['type'];

export type RejectionReason =
  | 'game_over'
  | 'in_combat'
  | 'not_in_combat'
  | 'quest_locked'
  | 'quest_already_started'
  | 'quest_not_started'
  | 'quest_already_completed'
  | 'quest_not_finished'
  | 'approach_already_used'
  | 'chest_already_opened'
  | 'inventory_full'
  | 'goblin_defeated'
  | 'goblin_has_no_amulet'
  | 'goblin_hostile'
  | 'missing_item'
  | 'item_not_usable'
  | 'full_health'
  | 'no_ability_points'
  | 'ability_at_cap';

/** What a check is for: the id of a quest approach, or an escape. */
export type CheckPurpose = string;
export type CombatStartReason = 'player_attack' | 'persuasion_backfired' | 'theft_noticed';
export type CombatEndReason = 'victory' | 'defeat' | 'fled';

/**
 * What happened while applying an action, in order. The UI animates dice and HP bars from
 * these; the Game Master narrates them. They describe results, they never cause changes.
 */
export type GameEvent =
  | {
      readonly type: 'action_rejected';
      readonly action: GameActionType;
      readonly reason: RejectionReason;
    }
  | {
      readonly type: 'ability_check';
      readonly purpose: CheckPurpose;
      readonly check: AbilityCheckResult;
    }
  | { readonly type: 'attack'; readonly attack: AttackResult }
  | { readonly type: 'combat_started'; readonly reason: CombatStartReason }
  | { readonly type: 'combat_ended'; readonly outcome: CombatEndReason }
  | {
      readonly type: 'goblin_disposition_changed';
      readonly from: GoblinDisposition;
      readonly to: GoblinDisposition;
    }
  | { readonly type: 'item_added'; readonly itemId: ItemId; readonly quantity: number }
  | { readonly type: 'item_removed'; readonly itemId: ItemId; readonly quantity: number }
  | { readonly type: 'coins_added'; readonly amount: number }
  | { readonly type: 'xp_gained'; readonly amount: number }
  /** One or more levels at once. `points` came with them; `hp` is the hero's after the gain. */
  | {
      readonly type: 'level_up';
      readonly level: number;
      readonly points: number;
      readonly hp: HitPoints;
    }
  | {
      readonly type: 'ability_increased';
      readonly ability: Ability;
      readonly value: number;
      readonly hp: HitPoints;
    }
  | { readonly type: 'chest_opened'; readonly loot: Loot }
  | { readonly type: 'healed'; readonly roll: DamageResult; readonly hp: HitPoints }
  | { readonly type: 'talked_to'; readonly characterId: string }
  | { readonly type: 'place_reached'; readonly placeId: string }
  | { readonly type: 'flag_set'; readonly flag: WorldFlag }
  | QuestEvent
  | { readonly type: 'player_defeated' };

export type ActionResult = { readonly state: GameState; readonly events: readonly GameEvent[] };
