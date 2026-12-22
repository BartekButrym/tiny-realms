import type { HitPoints } from '../hp/hp';
import type { ItemId } from '../inventory/items';
import type { WorldFlag } from '../quest/types';

/**
 * Enemies as data (docs/EXPANSION.md, section 10). A kind says how an enemy fights and behaves, an
 * encounter says who fights together. Names, models, sounds and places belong to the web app.
 */
export type EnemyKind = 'goblin' | 'crab' | 'mushroom' | 'bat' | 'skull' | 'ghost' | 'cyclops';

export type EnemyBehaviour =
  /** Fights only when attacked, or when a quest makes it. */
  | { readonly type: 'peaceful' }
  /** Attacks a hero who comes closer than `noticeRange`; walks its route at `patrolSpeed`. */
  | { readonly type: 'aggressive'; readonly noticeRange: number; readonly patrolSpeed: number };

export type EnemyProfile = {
  readonly maxHp: number;
  readonly armorClass: number;
  /** Added to the d20 attack roll. */
  readonly attackBonus: number;
  /** Added to the d6 damage roll. */
  readonly damageModifier: number;
  readonly behaviour: EnemyBehaviour;
};

export type EnemyDisposition = 'hostile' | 'neutral' | 'friendly';

/** Ids are plain strings, so that tests can bring their own enemies. */
export type EnemyId = string;
export type EncounterId = string;

export type EnemyDefinition = {
  /** Unique in the whole world. */
  readonly id: EnemyId;
  readonly kind: EnemyKind;
  /** Quest enemies give none: the quest does (section 8.2). */
  readonly xp: number;
  readonly disposition: EnemyDisposition;
  /** What the hero takes from it once it is beaten. */
  readonly items: readonly ItemId[];
};

/** One to three enemies that always fight together, in the order they act. */
export type EncounterDefinition = {
  readonly id: EncounterId;
  readonly enemies: readonly [EnemyDefinition, ...EnemyDefinition[]];
  /** Once this flag is set, those still standing leave for good, without a fight and without XP. */
  readonly leavesWith?: WorldFlag;
};

export type EncounterCatalog = Readonly<Record<EncounterId, EncounterDefinition>>;

/**
 * One enemy of an adventure. Its HP live only here. At 0 HP it is defeated, for good unless the
 * hero loses that very fight.
 */
export type EnemyState = {
  readonly kind: EnemyKind;
  readonly encounterId: EncounterId;
  /** The world flag that makes it leave, or null when nothing does. From the definition, like `xp`. */
  readonly leavesWith: WorldFlag | null;
  readonly xp: number;
  readonly hp: HitPoints;
  readonly disposition: EnemyDisposition;
  readonly items: readonly ItemId[];
};

export type EnemyStates = Readonly<Record<EnemyId, EnemyState>>;
