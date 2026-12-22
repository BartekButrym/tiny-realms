import { DIFFICULTY } from '../checks/checks';
import type { Stats } from '../stats/stats';

/**
 * Balance of Forgotten Forest. Hand-tuned (GDD 4.1); this is the one place to change numbers.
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
/** The highest an ability can be raised to. */
export const ABILITY_CAP = 5;

/** The goblin: a weak but annoying opponent. The hero wins most duels, but not all. */
export const GOBLIN_PROFILE = {
  maxHp: 9,
  armorClass: 12,
  attackBonus: 3,
  damageModifier: 0,
} as const;

/** Charisma check to talk the goblin into giving the amulet back. */
export const PERSUADE_GOBLIN_DC = DIFFICULTY.medium;
/** Dexterity check to take the amulet without the goblin noticing. */
export const STEAL_AMULET_DC = 13;

/** A health potion restores d6 + 2 HP. */
export const HEALTH_POTION_HEALING = { dice: 1, modifier: 2 } as const;

/** Coins the ranger pays for the returned amulet. */
export const QUEST_REWARD_COINS = 10;
/** XP for the returned amulet: just enough for level 2. */
export const LOST_AMULET_XP = 100;
