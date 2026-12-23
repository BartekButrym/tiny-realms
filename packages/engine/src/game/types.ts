import type { AbilityCheckResult, D20Result } from '../checks/checks';
import type { AttackResult } from '../combat/combat';
import type { DamageResult } from '../combat/damage';
import type { CompanionState } from '../companion/types';
import type { EncounterId, EnemyDisposition, EnemyId, EnemyStates } from '../enemy/types';
import type { HitPoints } from '../hp/hp';
import type { Inventory } from '../inventory/inventory';
import type { ItemId } from '../inventory/items';
import type { ChestState, Loot } from '../loot/loot';
import type { PickupId, QuestEvent, QuestId, QuestLog, WorldFlag } from '../quest/types';
import type { Ability, Stats } from '../stats/stats';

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

/** Where the hero can rest; the hero wakes up at the last one after a defeat. */
export type RestPlace = 'camp' | 'inn';

/**
 * An ongoing fight: who is in it and whose turn it is, both sides as lists of ids in the order they
 * act. The HP of everybody stay where they always are (`player`, `enemies`).
 */
export type CombatState = {
  readonly encounterId: EncounterId;
  /** The number of the current round. */
  readonly round: number;
  /** The member of the party who acts next. The enemies act when all of the party have. */
  readonly turn: string;
  readonly party: readonly string[];
  /** Everybody who was standing when the fight began, also those who have fallen since. */
  readonly enemies: readonly EnemyId[];
};

/**
 * Authoritative rules state of one adventure. Only `applyAction` produces new versions;
 * UI state (open dialogue, hints, animations) lives elsewhere.
 * The hero has fallen when the player has 0 HP. The lost fight then stays in `combat` until the hero
 * wakes up; otherwise a fight is on while `combat` is not null.
 */
export type GameState = QuestLog & {
  readonly player: PlayerState;
  readonly companion: CompanionState;
  readonly enemies: EnemyStates;
  readonly chest: ChestState;
  readonly restPlace: RestPlace;
  readonly combat: CombatState | null;
};

/**
 * Everything the player can do that the rules care about. Quests are named by id; the ids of the
 * goblin approaches match the Game Master's allowlist (GDD 5.4).
 */
export type GameAction =
  /** Agree to help the giver of a quest. */
  | { readonly type: 'accept_quest'; readonly questId: QuestId }
  /** Try to get a quest done by an ability check or by paying for it, also before it was accepted. */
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
  /** Take something a quest needs from the ground, also before the quest was accepted. */
  | { readonly type: 'pick_up'; readonly questId: QuestId; readonly pickupId: PickupId }
  | { readonly type: 'open_chest' }
  /** Ask the companion to come along, or to wait at the inn. */
  | { readonly type: 'recruit_companion' }
  | { readonly type: 'dismiss_companion' }
  /** The companion tries to heal the hero; in a fight this is her turn. */
  | { readonly type: 'companion_heal' }
  /** Her turn in a fight: the hero is harder to hit until the end of the round. */
  | { readonly type: 'companion_guard' }
  /** `ambush`: the enemies noticed the hero and attack; otherwise the hero does. */
  | {
      readonly type: 'start_combat';
      readonly encounterId: EncounterId;
      readonly ambush?: true;
    }
  /** Turns of a fight. */
  | { readonly type: 'attack'; readonly targetId: EnemyId }
  | { readonly type: 'flee' }
  /** All HP back, and the place to wake up at from now on. */
  | { readonly type: 'rest'; readonly place: RestPlace }
  /** After a defeat: the only thing a fallen hero can do. */
  | { readonly type: 'wake_up' }
  | { readonly type: 'use_item'; readonly itemId: ItemId }
  /** Raise an ability by 1 for a point gained with a level. There is no taking it back. */
  | { readonly type: 'spend_ability_point'; readonly ability: Ability };

export type GameActionType = GameAction['type'];

export type RejectionReason =
  | 'hero_fallen'
  | 'hero_not_fallen'
  | 'in_combat'
  | 'not_in_combat'
  | 'not_your_turn'
  | 'quest_locked'
  | 'quest_already_started'
  | 'quest_not_started'
  | 'quest_already_completed'
  | 'quest_not_finished'
  | 'approach_already_used'
  | 'approach_closed'
  | 'already_taken'
  | 'chest_already_opened'
  | 'inventory_full'
  | 'enemy_defeated'
  | 'enemy_lacks_item'
  | 'enemy_hostile'
  | 'invalid_target'
  | 'not_enough_coins'
  | 'missing_item'
  | 'item_not_usable'
  | 'full_health'
  | 'companion_unavailable'
  | 'companion_already_following'
  | 'companion_not_following'
  | 'no_healing_attempts'
  | 'no_ability_points'
  | 'ability_at_cap';

/** What a check is for: the id of a quest approach, or an escape. */
export type CheckPurpose = string;
export type CombatStartReason =
  | 'player_attack'
  | 'ambush'
  | 'persuasion_backfired'
  | 'theft_noticed'
  | 'lure_failed'
  | 'sneak_noticed'
  | 'shaft_noticed';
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
  | {
      readonly type: 'combat_started';
      readonly reason: CombatStartReason;
      readonly enemies: readonly EnemyId[];
    }
  /** An enemy drops to 0 HP; the fight may go on. */
  | { readonly type: 'enemy_fallen'; readonly enemyId: EnemyId }
  /** `defeated`: the enemies that are beaten for good, which is none of them after a defeat. */
  | {
      readonly type: 'combat_ended';
      readonly outcome: CombatEndReason;
      readonly enemies: readonly EnemyId[];
      readonly defeated: readonly EnemyId[];
    }
  | {
      readonly type: 'enemy_disposition_changed';
      readonly enemyId: EnemyId;
      readonly from: EnemyDisposition;
      readonly to: EnemyDisposition;
    }
  | { readonly type: 'item_added'; readonly itemId: ItemId; readonly quantity: number }
  | { readonly type: 'item_removed'; readonly itemId: ItemId; readonly quantity: number }
  | { readonly type: 'coins_added'; readonly amount: number }
  | { readonly type: 'coins_removed'; readonly amount: number }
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
  | { readonly type: 'companion_joined' }
  | { readonly type: 'companion_left' }
  /** Until the end of the round. */
  | { readonly type: 'companion_guarding'; readonly armorClassBonus: number }
  /** Unconscious at 0 HP until the end of the fight, and then on her feet again. */
  | { readonly type: 'companion_fallen' }
  | { readonly type: 'companion_revived'; readonly hp: HitPoints }
  /** `roll` is null when the check failed; `hp` is the hero's afterwards. */
  | {
      readonly type: 'companion_healing';
      readonly check: D20Result;
      readonly roll: DamageResult | null;
      readonly hp: HitPoints;
      readonly attemptsLeft: number;
    }
  | { readonly type: 'talked_to'; readonly characterId: string }
  | { readonly type: 'place_reached'; readonly placeId: string }
  | { readonly type: 'flag_set'; readonly flag: WorldFlag }
  | QuestEvent
  | { readonly type: 'rested'; readonly place: RestPlace; readonly hp: HitPoints }
  | { readonly type: 'player_defeated' }
  | { readonly type: 'woke_up'; readonly place: RestPlace; readonly hp: HitPoints };

export type ActionResult = { readonly state: GameState; readonly events: readonly GameEvent[] };
