import type { Ability, CheckOutcome, CheckPurpose, ItemId, RestPlace } from '@tiny-realms/engine';
import type { RegionId } from '../world/regions';

/** English names of game terms shown in the HUD, the dialogue and the event log. */

export const ABILITY_NAMES: Readonly<Record<Ability, string>> = {
  strength: 'Strength',
  dexterity: 'Dexterity',
  charisma: 'Charisma',
  constitution: 'Constitution',
};

export const ITEM_NAMES: Readonly<Record<ItemId, string>> = {
  ranger_amulet: "Ranger's amulet",
  health_potion: 'Healing potion',
  herbs: 'Herbs',
  timber: 'Bundle of timber',
  medallion: 'Tarnished medallion',
};

export const REGION_NAMES: Readonly<Record<RegionId, string>> = {
  forgotten_forest: 'Forgotten Forest',
  birchford: 'Birchford',
  mirror_lake: 'Mirror Lake',
  gloomfen: 'Gloomfen',
  greyridge: 'Greyridge',
};

/** Where the hero rests and wakes up, after "You rest" and "You wake up". */
export const REST_PLACE_NAMES: Readonly<Record<RestPlace, string>> = {
  camp: 'by the campfire',
  inn: 'at the inn',
};

/** The woods between the regions. */
export const WILDS_NAME = 'The wilds';

const CHECK_NAMES: Readonly<Record<string, string>> = {
  persuade_goblin: 'Persuasion',
  steal_amulet: 'Theft',
  lift_stones: 'Lifting the stones',
  lure_crabs: 'Luring the crabs',
  sneak_past: 'Sneaking',
  heave_trunk: 'Heaving the tree',
  comfort_ghost: 'Comforting the ghost',
  collapse_shaft: 'Bringing down the shaft',
  flee: 'Escape',
};

/** The name of an ability check by its purpose: a quest approach or an escape. */
export function checkName(purpose: CheckPurpose): string {
  return CHECK_NAMES[purpose] ?? 'Check';
}

export const OUTCOME_NAMES: Readonly<Record<CheckOutcome, string>> = {
  critical_success: 'critical success!',
  success: 'success',
  failure: 'failure',
  critical_failure: 'critical failure!',
};

/** "+2", "0", "-1": a modifier as the roll breakdown shows it. */
export function signed(value: number): string {
  return value >= 0 ? `+${value}` : String(value);
}

/** "1 ability point", "2 ability points". */
export function abilityPointsLabel(amount: number): string {
  return `${amount} ability ${amount === 1 ? 'point' : 'points'}`;
}

/** "1 coin", "10 coins". */
export function coinsLabel(amount: number): string {
  return `${amount} ${amount === 1 ? 'coin' : 'coins'}`;
}
