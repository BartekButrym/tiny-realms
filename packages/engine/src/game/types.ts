import type { AbilityCheckResult } from '../checks/checks';
import type { AttackResult, DamageResult } from '../combat/combat';
import type { HitPoints } from '../hp/hp';
import type { Inventory } from '../inventory/inventory';
import type { ItemId } from '../inventory/items';
import type { ChestState, Loot } from '../loot/loot';
import type { QuestState, QuestStatus } from '../quest/quest';
import type { Stats } from '../stats/stats';

export type GoblinDisposition = 'hostile' | 'neutral' | 'friendly';

export type PlayerState = {
  readonly hp: HitPoints;
  readonly stats: Stats;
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
export type GameState = {
  readonly player: PlayerState;
  readonly goblin: GoblinState;
  readonly quest: QuestState;
  readonly chest: ChestState;
  readonly combat: CombatState | null;
};

/**
 * Everything the player can do that the rules care about. Goblin action names match the
 * Game Master's allowlist (GDD 5.4), so a GM option maps 1:1 to an engine action.
 */
export type GameAction =
  /** Agree to help the ranger. */
  | { readonly type: 'accept_quest' }
  | { readonly type: 'open_chest' }
  /** Charisma check: the goblin hands the amulet over. */
  | { readonly type: 'persuade_goblin' }
  /** Dexterity check: take the amulet unnoticed. */
  | { readonly type: 'steal_amulet' }
  | { readonly type: 'start_combat' }
  /** Combat round actions. */
  | { readonly type: 'attack' }
  | { readonly type: 'flee' }
  | { readonly type: 'use_item'; readonly itemId: ItemId }
  /** Hand the amulet to the ranger; completes the quest. */
  | { readonly type: 'return_amulet' };

export type GameActionType = GameAction['type'];

export type RejectionReason =
  | 'game_over'
  | 'in_combat'
  | 'not_in_combat'
  | 'quest_already_started'
  | 'quest_not_started'
  | 'quest_already_completed'
  | 'missing_amulet'
  | 'chest_already_opened'
  | 'inventory_full'
  | 'goblin_defeated'
  | 'goblin_has_no_amulet'
  | 'goblin_hostile'
  | 'missing_item'
  | 'item_not_usable'
  | 'full_health';

export type CheckPurpose = 'persuade_goblin' | 'steal_amulet' | 'flee';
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
  | { readonly type: 'chest_opened'; readonly loot: Loot }
  | { readonly type: 'healed'; readonly roll: DamageResult; readonly hp: HitPoints }
  | { readonly type: 'quest_status_changed'; readonly from: QuestStatus; readonly to: QuestStatus }
  | { readonly type: 'player_defeated' };

export type ActionResult = { readonly state: GameState; readonly events: readonly GameEvent[] };
