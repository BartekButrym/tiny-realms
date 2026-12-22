import {
  ABILITY_CAP,
  ABILITY_POINTS_PER_LEVEL,
  BASE_HIT_POINTS,
  HIT_POINTS_PER_CONSTITUTION,
  HIT_POINTS_PER_LEVEL,
  LEVEL_XP,
  PLAYER_START_STATS,
} from '../game/config';
import type { PlayerState } from '../game/types';
import { raiseMaxHitPoints } from '../hp/hp';
import { ABILITIES, type Ability, type Stats } from '../stats/stats';

/**
 * Experience and levels (docs/EXPANSION.md, section 9). The level always follows from the XP, and
 * max HP from Constitution and the level; the numbers are in `game/config.ts`.
 */
export const MAX_LEVEL = LEVEL_XP.length;

function assertXp(xp: number): void {
  if (!Number.isInteger(xp) || xp < 0) {
    throw new RangeError(`XP must be a non-negative integer, got ${xp}`);
  }
}

/** The level reached with `xp` in total. */
export function levelForXp(xp: number): number {
  assertXp(xp);
  return LEVEL_XP.filter((needed) => xp >= needed).length;
}

export type LevelProgress = {
  readonly level: number;
  /** XP gained since this level began. */
  readonly current: number;
  /** XP from the start of this level to the next one, or null at the last level. */
  readonly needed: number | null;
};

export function levelProgress(xp: number): LevelProgress {
  const level = levelForXp(xp);
  const start = LEVEL_XP[level - 1] ?? 0;
  const next = LEVEL_XP[level];
  return { level, current: xp - start, needed: next === undefined ? null : next - start };
}

/** Maximum HP: 16 + 2 × Constitution + 2 × (level − 1), at least 1. */
export function maxHitPoints(stats: Stats, level: number): number {
  return Math.max(
    1,
    BASE_HIT_POINTS +
      HIT_POINTS_PER_CONSTITUTION * stats.constitution +
      HIT_POINTS_PER_LEVEL * (level - 1),
  );
}

/** All ability points a hero of this level has been given. */
function abilityPointsAt(level: number): number {
  return ABILITY_POINTS_PER_LEVEL * (level - 1);
}

/** Adds XP, with every level it brings: their ability points, max HP and as much current HP. */
export function gainXp(player: PlayerState, amount: number): PlayerState {
  assertXp(amount);
  const xp = player.xp + amount;
  const level = levelForXp(xp);
  if (level === player.level) return { ...player, xp };
  return {
    ...player,
    xp,
    level,
    unspentPoints: player.unspentPoints + abilityPointsAt(level) - abilityPointsAt(player.level),
    hp: raiseMaxHitPoints(player.hp, maxHitPoints(player.stats, level)),
  };
}

/**
 * Spends one point on `ability`. Whether the hero may is up to `actionRejection`; the character
 * panel also uses this to show what a point would change.
 */
export function raiseAbility(player: PlayerState, ability: Ability): PlayerState {
  const stats = { ...player.stats, [ability]: player.stats[ability] + 1 };
  return {
    ...player,
    stats,
    unspentPoints: player.unspentPoints - 1,
    hp: raiseMaxHitPoints(player.hp, maxHitPoints(stats, player.level)),
  };
}

export type AbilityPoints = Readonly<Record<Ability, number>>;

/** The points the hero has put into each ability so far. */
export function spentAbilityPoints(stats: Stats): AbilityPoints {
  const spent = (ability: Ability) => stats[ability] - PLAYER_START_STATS[ability];
  return {
    strength: spent('strength'),
    dexterity: spent('dexterity'),
    charisma: spent('charisma'),
    constitution: spent('constitution'),
  };
}

export type RestoredProgress = Pick<PlayerState, 'xp' | 'level' | 'unspentPoints' | 'stats'> & {
  readonly maxHp: number;
};

/** The hero's progress from what a save keeps, or null when no hero could have got there. */
export function restoreProgress(xp: number, spent: AbilityPoints): RestoredProgress | null {
  const level = levelForXp(xp);
  const total = ABILITIES.reduce((sum, ability) => sum + spent[ability], 0);
  const unspentPoints = abilityPointsAt(level) - total;
  const stats: Stats = {
    strength: PLAYER_START_STATS.strength + spent.strength,
    dexterity: PLAYER_START_STATS.dexterity + spent.dexterity,
    charisma: PLAYER_START_STATS.charisma + spent.charisma,
    constitution: PLAYER_START_STATS.constitution + spent.constitution,
  };
  const possible = ABILITIES.every(
    (ability) => spent[ability] >= 0 && stats[ability] <= ABILITY_CAP,
  );
  if (!possible || unspentPoints < 0) return null;
  return { xp, level, unspentPoints, stats, maxHp: maxHitPoints(stats, level) };
}
