import { DIFFICULTY } from '../checks/checks';
import type { EnemyKind, EnemyProfile } from '../enemy/types';
import type { Stats } from '../stats/stats';
import type { RestPlace } from './types';

/**
 * Balance of the game (GDD 4.1, docs/EXPANSION.md); this is the one place to change numbers.
 */

/** The GDD sample hero: 20/20 HP (from Constitution), STR +2, DEX +2, CHA +1, CON +2. */
export const PLAYER_START_STATS: Stats = {
  strength: 2,
  dexterity: 2,
  charisma: 1,
  constitution: 2,
};

/** Max HP = 16 + 2 × Constitution + 2 × (level − 1). */
export const BASE_HIT_POINTS = 16;
export const HIT_POINTS_PER_CONSTITUTION = 2;
export const HIT_POINTS_PER_LEVEL = 2;

/** XP needed in total for each level, from level 1 (docs/EXPANSION.md, section 9). */
export const LEVEL_XP: readonly number[] = [0, 100, 250, 450, 700];
/** Ability points that come with each new level. */
export const ABILITY_POINTS_PER_LEVEL = 1;
/** Mira, the companion (docs/EXPANSION.md, section 13). Her numbers do not come from the hero's. */
export const COMPANION = {
  baseHitPoints: 14,
  /** For every level of the hero above the first. */
  hitPointsPerLevel: 2,
  /** Between two rests. */
  healingAttempts: 3,
  /** d20 + bonus against the DC; a success heals d6 + modifier, a natural 20 2d6 + modifier. */
  healing: { bonus: 3, difficultyClass: 11, modifier: 3 },
  /** Added to the checks marked for her in the quest data. */
  assistBonus: 2,
  armorClass: 11,
  attackBonus: 2,
  damageModifier: 0,
  /** Added to the hero's AC until the end of the round. */
  guardBonus: 2,
  /** After a fight in which she fell: a quarter of max HP, rounded up. */
  revivedHitPointsDivisor: 4,
} as const;

/** The highest an ability can be raised to. */
export const ABILITY_CAP = 5;

/**
 * How every kind of enemy fights and behaves. The goblin is as in the MVP: the hero wins most duels
 * with it, but not all. The others were set with a simulation (`combat/balance.test.ts`), so that a
 * hero of the expected level wins 75-95% of the fights with their encounters.
 */
export const ENEMY_PROFILES: Readonly<Record<EnemyKind, EnemyProfile>> = {
  goblin: {
    maxHp: 9,
    armorClass: 12,
    attackBonus: 3,
    damageModifier: 0,
    behaviour: { type: 'peaceful' },
  },
  crab: {
    maxHp: 7,
    armorClass: 13,
    attackBonus: 2,
    damageModifier: 0,
    behaviour: { type: 'aggressive', noticeRange: 2.5, patrolSpeed: 0.6 },
  },
  mushroom: {
    maxHp: 9,
    armorClass: 11,
    attackBonus: 3,
    damageModifier: 0,
    behaviour: { type: 'aggressive', noticeRange: 2.3, patrolSpeed: 0.5 },
  },
  bat: {
    maxHp: 4,
    armorClass: 13,
    attackBonus: 3,
    damageModifier: -1,
    behaviour: { type: 'aggressive', noticeRange: 2.7, patrolSpeed: 1 },
  },
  skull: {
    maxHp: 6,
    armorClass: 12,
    attackBonus: 3,
    damageModifier: 0,
    behaviour: { type: 'aggressive', noticeRange: 2.3, patrolSpeed: 0.7 },
  },
  ghost: {
    maxHp: 20,
    armorClass: 13,
    attackBonus: 4,
    damageModifier: 1,
    behaviour: { type: 'peaceful' },
  },
  cyclops: {
    maxHp: 12,
    armorClass: 11,
    attackBonus: 3,
    damageModifier: 1,
    behaviour: { type: 'peaceful' },
  },
};

/** XP for a free-roaming enemy; quest enemies give none. */
export const ROAMING_ENEMY_XP = 15;
/** How long free-roaming enemies leave the hero alone after an escape, in seconds. */
export const ESCAPE_GRACE_SECONDS = 5;

/** What a rest costs. It brings back all HP, and the hero wakes up there after a defeat. */
export const REST_COST: Readonly<Record<RestPlace, number>> = { camp: 0, inn: 5 };
/** After a defeat: half of max HP, rounded up, and 20% of the coins gone, rounded down. */
export const WAKE_UP_HP_DIVISOR = 2;
export const DEFEAT_COINS_PERCENT = 20;

/** Charisma check to talk the goblin into giving the amulet back. */
export const PERSUADE_GOBLIN_DC = DIFFICULTY.medium;
/** Dexterity check to take the amulet without the goblin noticing. */
export const STEAL_AMULET_DC = 13;

/** The broken bridge: timber or coins for the masons, or a Strength check without either. */
export const BRIDGE_TIMBER = 3;
export const BRIDGE_COINS = 15;
export const LIFT_STONES_DC = 15;
export const BROKEN_BRIDGE_XP = 100;

/** Crab trouble: a Dexterity check to lead the crabs away with bait. */
export const LURE_CRABS_DC = DIFFICULTY.medium;
export const CRAB_TROUBLE_COINS = 10;
export const CRAB_TROUBLE_XP = 75;

/** The lost healer: past the mushrooms unseen, or the fallen tree heaved up at its crown. */
export const SNEAK_TO_MIRA_DC = 13;
export const HEAVE_TRUNK_DC = 13;
export const LOST_HEALER_XP = 150;

/** Fen lights: a Charisma check to talk the ghost into leaving. */
export const COMFORT_GHOST_DC = 13;
/** While Mira is there. Her bonus does not come on top of it. */
export const COMFORT_GHOST_WITH_MIRA_DC = DIFFICULTY.easy;
export const FEN_LIGHTS_COINS = 15;
export const FEN_LIGHTS_XP = 125;

/** The silent mine: a Dexterity check to bring down the old shaft unseen. */
export const COLLAPSE_SHAFT_DC = DIFFICULTY.hard;
export const SILENT_MINE_COINS = 30;
export const SILENT_MINE_XP = 250;

/** A health potion restores d6 + 2 HP. */
export const HEALTH_POTION_HEALING = { dice: 1, modifier: 2 } as const;

/** Coins the ranger pays for the returned amulet. */
export const QUEST_REWARD_COINS = 10;
/** XP for the returned amulet: just enough for level 2. */
export const LOST_AMULET_XP = 100;
