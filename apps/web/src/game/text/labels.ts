import type { Ability, CheckPurpose, ItemId, RestPlace } from '@tiny-realms/engine';
import { textFor } from '../../i18n/script';
import { texts } from '../../i18n/texts';
import type { RegionId } from '../world/regions';

/** Names of game terms in the language of the game, for the HUD, the dialogue and the event log. */

export const abilityName = (ability: Ability): string => texts().labels.abilities[ability];

/** "Bundle of timber ×3". */
export const itemsLabel = (item: ItemId, quantity: number): string =>
  `${texts().labels.items[item]} ×${quantity}`;

/** A region, or the woods between them. */
export const regionName = (region: RegionId | null): string =>
  region === null ? texts().places.wilds : texts().places.regions[region];

/** Where the hero rests and wakes up, after "You rest" and "You wake up". */
export const restPlaceName = (place: RestPlace): string => texts().labels.restPlaces[place];

/** The name of an ability check by its purpose: a quest approach or an escape. */
export function checkName(purpose: CheckPurpose): string {
  const { checks, check } = texts().labels;
  return textFor(checks, purpose) ?? check;
}

/** "Charisma, DC 12". */
export const checkLabel = (ability: Ability, difficultyClass: number): string =>
  `${abilityName(ability)}, ${texts().labels.dc} ${difficultyClass}`;

/** "+2", "0", "-1": a modifier as the roll breakdown shows it. */
export function signed(value: number): string {
  return value >= 0 ? `+${value}` : String(value);
}

/** "Health: 12/20". */
export const healthLabel = ({ current, max }: { current: number; max: number }): string =>
  `${texts().labels.health}: ${current}/${max}`;

/** "1 ability point", "2 ability points". */
export const abilityPointsLabel = (amount: number): string => texts().labels.abilityPoints(amount);

/** "1 coin", "10 coins". */
export const coinsLabel = (amount: number): string => texts().labels.coins(amount);
