import type {
  Ability,
  AttackResult,
  CombatStartReason,
  RejectionReason,
} from '@tiny-realms/engine';
import { labels } from './labels';

const { coins } = labels;

/** What the engine events are told with, in the event log and after a choice in a dialogue. */
export const events = {
  /** Why something cannot be done now. */
  rejections: {
    hero_fallen: 'You have fallen. Wake up first.',
    hero_not_fallen: 'You are wide awake.',
    in_combat: 'Not now: you are in a fight!',
    not_in_combat: 'You are not fighting anyone.',
    not_your_turn: 'Somebody else acts first.',
    quest_locked: 'It is too early for that.',
    quest_already_started: 'You already promised to help.',
    quest_not_started: 'Nobody has asked for your help with that yet.',
    quest_already_completed: 'That is already done.',
    quest_not_finished: 'You are not done with that yet.',
    approach_already_used: 'You have already found a way.',
    approach_closed: 'You have tried that. There must be another way.',
    already_taken: 'You have already taken that.',
    chest_already_opened: 'The chest is already empty.',
    inventory_full: 'That will not fit in your pack.',
    enemy_defeated: 'There is nobody left to face there.',
    enemy_lacks_item: 'What you want is not there any more.',
    enemy_hostile: 'They will not listen to you.',
    invalid_target: 'You cannot attack that.',
    not_enough_coins: 'You do not have enough coins.',
    missing_item: 'You do not have that item.',
    item_not_usable: 'That cannot be used.',
    full_health: 'You are at full health.',
    companion_unavailable: 'There is nobody to ask.',
    companion_already_following: 'Mira is with you already.',
    companion_not_following: 'Mira is not with you.',
    no_healing_attempts: 'Mira has no herbs left. She can heal you again after a rest.',
    no_ability_points: 'You have no ability points to spend.',
    ability_at_cap: 'That ability cannot go any higher.',
  } satisfies Record<RejectionReason, string>,
  youAttack: 'You attack',
  miraAttacks: 'Mira attacks',
  attackOutcomes: {
    critical_hit: 'critical hit!',
    hit: 'hit',
    miss: 'miss',
    critical_miss: 'critical miss!',
  } satisfies Record<AttackResult['outcome'], string>,
  damage: 'Damage',
  healing: 'Healing',
  quest: (title: string, text: string): string => `Quest "${title}": ${text}`,
  /** How a fight starts; an ambush is told by `enemies.ambush`. */
  fightStarts: {
    player_attack: 'You draw your weapon. The fight begins!',
    persuasion_backfired: 'The goblin flies into a rage and lunges at you. Fight!',
    theft_noticed: 'The goblin catches you red-handed. Fight!',
    lure_failed: 'The crabs lose interest in the bait and turn on you. Fight!',
    shaft_noticed: 'The prop cracks too early, and the cyclops turns around. Fight!',
    sneak_noticed: 'A twig snaps, and both mushrooms turn towards you. Fight!',
  } satisfies Record<Exclude<CombatStartReason, 'ambush'>, string>,
  fightWon: 'The fight is won.',
  defeat: 'You fall to the ground…',
  fled: 'You manage to escape. Nobody follows you.',
  itemAdded: (item: string): string => `You get: ${item}.`,
  itemRemoved: (item: string): string => `You lose: ${item}.`,
  coinsAdded: (amount: number): string => `You get ${coins(amount)}.`,
  coinsRemoved: (amount: number): string => `You lose ${coins(amount)}.`,
  xpGained: (amount: number): string => `You gain ${amount} XP.`,
  levelUp: (level: number, points: number): string =>
    `You reach level ${level}! You get ${labels.abilityPoints(points)}.`,
  abilityRises: (ability: Ability, value: string): string =>
    `${labels.abilities[ability]} rises to ${value}.`,
  chestOpened: 'The lid creaks and gives way.',
  potion: 'You drink the potion',
  miraJoins: 'Mira joins you.',
  miraLeaves: 'Mira goes back to the inn.',
  miraGuards: (bonus: string): string =>
    `Mira steps in front of you: AC ${bonus} until the end of the round.`,
  miraFalls: 'Mira falls, unconscious.',
  miraRevived: 'Mira is back on her feet',
  miraHeals: 'Mira tends your wounds',
  rested: (place: string): string => `You rest ${place}.`,
  wokeUp: (place: string): string => `You wake up ${place}, sore but alive.`,
};
