import {
  COMPANION_ID,
  HERO_ID,
  type AttackResult,
  type D20Result,
  type DamageResult,
  type GameEvent,
  type RejectionReason,
} from '@tiny-realms/engine';
import { capitalized, describeGroup, enemyInfo, fighterInfo } from '../combat/enemyInfo';
import {
  ABILITY_NAMES,
  ITEM_NAMES,
  OUTCOME_NAMES,
  REST_PLACE_NAMES,
  abilityPointsLabel,
  checkName,
  coinsLabel,
  signed,
} from './labels';
import { questTexts } from '../quests/questTexts';

/**
 * Turns engine events into English sentences for the dialogue and the event log. Rolls show the
 * whole sum (die, modifiers, total, target), so the math is never hidden (GDD 11.1). Pure:
 * the text only describes what the engine already decided.
 */

const REJECTION_TEXT: Readonly<Record<RejectionReason, string>> = {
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
};

/** Why something cannot be done now. */
export const rejectionText = (reason: RejectionReason): string => REJECTION_TEXT[reason];

/** "d20 14 +1 = 15" (modifiers left out when there are none). */
function rollSum(roll: D20Result): string {
  if (roll.modifiers.length === 0) return `d20 ${roll.natural}`;
  return `d20 ${roll.natural} ${signed(roll.modifierTotal)} = ${roll.total}`;
}

/** "d6 4 +2 = 6", "2d6 3+5 = 8". */
function damageSum(damage: DamageResult): string {
  const dice = damage.rolls.length === 1 ? 'd6' : `${damage.rolls.length}d6`;
  const faces = damage.rolls.join('+');
  const modifier = damage.modifier === 0 ? '' : ` ${signed(damage.modifier)}`;
  return `${dice} ${faces}${modifier} = ${damage.total}`;
}

function describeAttack(attack: AttackResult): string {
  const who =
    attack.attackerId === HERO_ID
      ? 'You attack'
      : `${capitalized(fighterInfo(attack.attackerId).inText)} attacks`;
  const whom = attack.targetId === COMPANION_ID ? ' Mira' : '';
  const hit = attack.outcome === 'hit' || attack.outcome === 'critical_hit';
  const verdict = {
    critical_hit: 'critical hit!',
    hit: 'hit',
    miss: 'miss',
    critical_miss: 'critical miss!',
  }[attack.outcome];
  const end = verdict.endsWith('!') ? '' : '.';
  const parts = [
    `${who}${whom}: ${rollSum(attack.roll)} against AC ${attack.roll.target} — ${verdict}${end}`,
  ];
  if (hit && attack.damage) {
    const target = fighterInfo(attack.targetId).name;
    parts.push(
      `Damage: ${damageSum(attack.damage)}. ${target}: ${attack.targetHp.current}/${attack.targetHp.max} HP.`,
    );
  }
  return parts.join(' ');
}

function describeQuestStatus(
  event: Extract<GameEvent, { type: 'quest_status_changed' }>,
): string | null {
  const { title, started, ready, completed } = questTexts(event.questId);
  switch (event.to) {
    case 'locked':
    case 'available':
      // The hero has to hear of it first.
      return null;
    case 'active':
      return `Quest "${title}": ${started}`;
    case 'ready_to_turn_in':
      return `Quest "${title}": ${ready}`;
    case 'completed':
      return `Quest "${title}": ${completed}`;
  }
}

/** One sentence per event, or null for events that need no text of their own. */
export function describeEvent(event: GameEvent): string | null {
  switch (event.type) {
    case 'action_rejected':
      return REJECTION_TEXT[event.reason];
    case 'ability_check': {
      const { check } = event;
      return `${checkName(event.purpose)} (${ABILITY_NAMES[check.ability]}): ${rollSum(check)} against DC ${check.target} — ${OUTCOME_NAMES[check.outcome]}`;
    }
    case 'attack':
      return describeAttack(event.attack);
    case 'combat_started':
      return {
        ambush: `${capitalized(describeGroup(event.enemies))} ${event.enemies.length === 1 ? 'attacks' : 'attack'} you!`,
        player_attack: 'You draw your weapon. The fight begins!',
        persuasion_backfired: 'The goblin flies into a rage and lunges at you. Fight!',
        theft_noticed: 'The goblin catches you red-handed. Fight!',
        lure_failed: 'The crabs lose interest in the bait and turn on you. Fight!',
        shaft_noticed: 'The prop cracks too early, and the cyclops turns around. Fight!',
        sneak_noticed: 'A twig snaps, and both mushrooms turn towards you. Fight!',
      }[event.reason];
    case 'enemy_fallen':
      return `${capitalized(enemyInfo(event.enemyId).inText)} falls, defeated.`;
    case 'combat_ended':
      switch (event.outcome) {
        case 'victory':
          // With one enemy its fall has said it all.
          return event.enemies.length === 1 ? null : 'The fight is won.';
        case 'defeat':
          return 'You fall to the ground…';
        case 'fled':
          return 'You manage to escape. Nobody follows you.';
      }
      break;
    case 'enemy_disposition_changed': {
      const who = capitalized(enemyInfo(event.enemyId).inText);
      return {
        friendly: `${who} looks at you more kindly.`,
        neutral: `${who} calms down.`,
        hostile: `${who} is hostile now.`,
      }[event.to];
    }
    case 'item_added':
      return `You get: ${ITEM_NAMES[event.itemId]} ×${event.quantity}.`;
    case 'item_removed':
      return `You lose: ${ITEM_NAMES[event.itemId]} ×${event.quantity}.`;
    case 'coins_added':
      return `You get ${coinsLabel(event.amount)}.`;
    case 'coins_removed':
      return `You lose ${coinsLabel(event.amount)}.`;
    case 'xp_gained':
      return `You gain ${event.amount} XP.`;
    case 'level_up':
      return `You reach level ${event.level}! You get ${abilityPointsLabel(event.points)}. Health: ${event.hp.current}/${event.hp.max}.`;
    case 'ability_increased': {
      const health =
        event.ability === 'constitution' ? ` Health: ${event.hp.current}/${event.hp.max}.` : '';
      return `${ABILITY_NAMES[event.ability]} rises to ${signed(event.value)}.${health}`;
    }
    case 'chest_opened':
      return 'The lid creaks and gives way.';
    case 'healed':
      return `You drink the potion: ${damageSum(event.roll)} HP. Health: ${event.hp.current}/${event.hp.max}.`;
    case 'quest_status_changed':
      return describeQuestStatus(event);
    case 'quest_objective_progressed': {
      const { title, objectives } = questTexts(event.questId);
      const text = objectives[event.objectiveId]?.text ?? event.objectiveId;
      return `Quest "${title}": ${text} (${event.current}/${event.required})`;
    }
    case 'companion_joined':
      return 'Mira joins you.';
    case 'companion_left':
      return 'Mira goes back to the inn.';
    case 'companion_guarding':
      return `Mira steps in front of you: AC ${signed(event.armorClassBonus)} until the end of the round.`;
    case 'companion_fallen':
      return 'Mira falls, unconscious.';
    case 'companion_revived':
      return `Mira is back on her feet: ${event.hp.current}/${event.hp.max} HP.`;
    case 'companion_healing': {
      const { check, roll, hp } = event;
      const outcome = OUTCOME_NAMES[check.outcome];
      const verdict = `Mira tends your wounds: ${rollSum(check)} against DC ${check.target} — ${outcome}${outcome.endsWith('!') ? '' : '.'}`;
      return roll
        ? `${verdict} Healing: ${damageSum(roll)} HP. Health: ${hp.current}/${hp.max}.`
        : verdict;
    }
    case 'talked_to':
    case 'place_reached':
    case 'flag_set':
      return null;
    case 'player_defeated':
      return null;
    case 'rested':
      return `You rest ${REST_PLACE_NAMES[event.place]}. Health: ${event.hp.current}/${event.hp.max}.`;
    case 'woke_up':
      return `You wake up ${REST_PLACE_NAMES[event.place]}, sore but alive. Health: ${event.hp.current}/${event.hp.max}.`;
  }
}

export function describeEvents(events: readonly GameEvent[]): string[] {
  return events.flatMap((event) => {
    const text = describeEvent(event);
    return text === null ? [] : [text];
  });
}
