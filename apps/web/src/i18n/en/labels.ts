import type { Ability, CheckOutcome, ItemId, RestPlace } from '@tiny-realms/engine';
import type { DialogueSpeaker } from '../../game/dialogue/dialogue';

/** Names of game terms, shown in the HUD, the dialogue and the event log. */
export const labels = {
  you: 'You',
  mira: 'Mira',
  abilities: {
    strength: 'Strength',
    dexterity: 'Dexterity',
    charisma: 'Charisma',
    constitution: 'Constitution',
  } satisfies Record<Ability, string>,
  items: {
    ranger_amulet: "Ranger's amulet",
    health_potion: 'Healing potion',
    herbs: 'Herbs',
    timber: 'Bundle of timber',
    medallion: 'Tarnished medallion',
  } satisfies Record<ItemId, string>,
  /** After "You rest", "You wake up". */
  restPlaces: { camp: 'by the campfire', inn: 'at the inn' } satisfies Record<RestPlace, string>,
  /** By the approach of a quest, or the escape from a fight. */
  checks: {
    persuade_goblin: 'Persuasion',
    steal_amulet: 'Theft',
    lift_stones: 'Lifting the stones',
    lure_crabs: 'Luring the crabs',
    sneak_past: 'Sneaking',
    heave_trunk: 'Heaving the tree',
    comfort_ghost: 'Comforting the ghost',
    collapse_shaft: 'Bringing down the shaft',
    flee: 'Escape',
  },
  check: 'Check',
  outcomes: {
    critical_success: 'critical success!',
    success: 'success',
    failure: 'failure',
    critical_failure: 'critical failure!',
  } satisfies Record<CheckOutcome, string>,
  /** The narrator is titled with the name of the object. */
  speakers: {
    ranger: 'Tarmen the Ranger',
    goblin: 'Snibrik the Goblin',
    elder: 'Ormuld the Elder',
    innkeeper: 'Belda the Innkeeper',
    blacksmith: 'Brumdar the Blacksmith',
    fisherman: 'Selmik the Fisherman',
    mira: 'Mira',
    ghost: 'Ghost',
  } satisfies Record<Exclude<DialogueSpeaker, 'narrator'>, string>,
  /** The notation of the dice. */
  dice: { d20: 'd20', d6: 'd6' },
  dc: 'DC',
  ac: 'AC',
  hp: 'HP',
  xp: 'XP',
  against: 'against',
  health: 'Health',
  damage: 'damage',
  gameMaster: 'Game Master',
  /** "1 coin", "10 coins". */
  coins: (amount: number): string => `${amount} ${amount === 1 ? 'coin' : 'coins'}`,
  /** "1 ability point", "2 ability points". */
  abilityPoints: (amount: number): string =>
    `${amount} ability ${amount === 1 ? 'point' : 'points'}`,
};
