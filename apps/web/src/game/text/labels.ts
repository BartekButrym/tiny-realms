import type { Ability, CheckOutcome, ItemId, QuestStatus } from '@tiny-realms/engine';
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
};

export const REGION_NAMES: Readonly<Record<RegionId, string>> = {
  forgotten_forest: 'Forgotten Forest',
  birchford: 'Birchford',
  mirror_lake: 'Mirror Lake',
  gloomfen: 'Gloomfen',
  greyridge: 'Greyridge',
};

/** The woods between the regions. */
export const WILDS_NAME = 'The wilds';

export const QUEST_TITLE = 'The Lost Amulet';

/** What the quest log says to do next in each quest status. */
export const QUEST_STATUS_TEXT: Readonly<Record<QuestStatus, string>> = {
  not_started: 'Talk to the ranger at the camp.',
  active: "Find the ranger's amulet in the old ruins.",
  amulet_found: 'Bring the amulet back to the ranger.',
  completed: 'Completed: the ranger has the amulet back.',
};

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

/** "1 coin", "10 coins". */
export function coinsLabel(amount: number): string {
  return `${amount} ${amount === 1 ? 'coin' : 'coins'}`;
}
