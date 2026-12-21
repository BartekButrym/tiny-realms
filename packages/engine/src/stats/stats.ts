/** The four abilities of the MVP (GDD 4.1). */
export type Ability = 'strength' | 'dexterity' | 'charisma' | 'constitution';

export const ABILITIES: readonly Ability[] = ['strength', 'dexterity', 'charisma', 'constitution'];

/**
 * Character abilities. Each value is the modifier added to a d20 roll (Strength +2 means
 * "add 2"), not a D&D ability score: the GDD asks for a simplified system.
 */
export type Stats = Readonly<Record<Ability, number>>;

/**
 * One term of a roll's total, with its source, so the UI can show the math
 * ("d20 14 + Charisma +1 = 15 vs DC 12") instead of a bare number.
 */
export type Modifier = { readonly source: string; readonly value: number };

/** The modifier an ability adds to a roll, labelled with the ability. */
export function abilityModifier(stats: Stats, ability: Ability): Modifier {
  return { source: ability, value: stats[ability] };
}

/** Sum of all modifier values. */
export function sumModifiers(modifiers: readonly Modifier[]): number {
  return modifiers.reduce((total, modifier) => total + modifier.value, 0);
}

/** Drops zero-valued modifiers that would only clutter the roll breakdown. */
export function nonZeroModifiers(modifiers: readonly Modifier[]): Modifier[] {
  return modifiers.filter((modifier) => modifier.value !== 0);
}

export const BASE_HIT_POINTS = 16;
export const HIT_POINTS_PER_CONSTITUTION = 2;
export const BASE_ARMOR_CLASS = 10;

/**
 * Maximum HP derived from Constitution: 16 + 2 × Constitution, at least 1.
 * The GDD sample hero (Constitution +2) gets 20 HP.
 */
export function maxHitPoints(stats: Stats): number {
  return Math.max(1, BASE_HIT_POINTS + HIT_POINTS_PER_CONSTITUTION * stats.constitution);
}

/** Armor class from dodging: 10 + Dexterity (GDD 4.1: Dexterity covers dodging). */
export function armorClass(stats: Stats): number {
  return BASE_ARMOR_CLASS + stats.dexterity;
}
