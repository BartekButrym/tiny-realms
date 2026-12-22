import type {
  AttackResult,
  D20Result,
  DamageResult,
  GameEvent,
  RejectionReason,
} from '@tiny-realms/engine';
import {
  ABILITY_NAMES,
  ITEM_NAMES,
  OUTCOME_NAMES,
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
  game_over: 'The adventure is over.',
  in_combat: 'Not now: you are in a fight!',
  not_in_combat: 'You are not fighting anyone.',
  quest_locked: 'It is too early for that.',
  quest_already_started: 'You already promised to help.',
  quest_not_started: 'Nobody has asked for your help with that yet.',
  quest_already_completed: 'That is already done.',
  quest_not_finished: 'You are not done with that yet.',
  approach_already_used: 'You have already found a way.',
  chest_already_opened: 'The chest is already empty.',
  inventory_full: 'That will not fit in your pack.',
  goblin_defeated: 'The goblin is defeated.',
  goblin_has_no_amulet: 'The goblin no longer has the amulet.',
  goblin_hostile: 'The goblin will not listen to you.',
  missing_item: 'You do not have that item.',
  item_not_usable: 'That cannot be used.',
  full_health: 'You are at full health.',
  no_ability_points: 'You have no ability points to spend.',
  ability_at_cap: 'That ability cannot go any higher.',
};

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
  const byPlayer = attack.attackerId === 'player';
  const who = byPlayer ? 'You attack' : 'The goblin attacks';
  const hit = attack.outcome === 'hit' || attack.outcome === 'critical_hit';
  const verdict = {
    critical_hit: 'critical hit!',
    hit: 'hit',
    miss: 'miss',
    critical_miss: 'critical miss!',
  }[attack.outcome];
  const end = verdict.endsWith('!') ? '' : '.';
  const parts = [
    `${who}: ${rollSum(attack.roll)} against AC ${attack.roll.target} — ${verdict}${end}`,
  ];
  if (hit && attack.damage) {
    const target = byPlayer ? 'Goblin' : 'You';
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
        player_attack: 'You draw your weapon. The fight begins!',
        persuasion_backfired: 'The goblin flies into a rage and lunges at you. Fight!',
        theft_noticed: 'The goblin catches you red-handed. Fight!',
      }[event.reason];
    case 'combat_ended':
      return {
        victory: 'The goblin falls, defeated.',
        defeat: 'You fall to the ground…',
        fled: 'You manage to escape. The goblin stays in the ruins.',
      }[event.outcome];
    case 'goblin_disposition_changed':
      return {
        friendly: 'The goblin looks at you more kindly.',
        neutral: 'The goblin calms down.',
        hostile: 'The goblin is hostile now.',
      }[event.to];
    case 'item_added':
      return `You get: ${ITEM_NAMES[event.itemId]} ×${event.quantity}.`;
    case 'item_removed':
      return `You lose: ${ITEM_NAMES[event.itemId]} ×${event.quantity}.`;
    case 'coins_added':
      return `You get ${coinsLabel(event.amount)}.`;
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
    case 'talked_to':
    case 'place_reached':
    case 'flag_set':
      return null;
    case 'player_defeated':
      return 'The adventure ends.';
  }
}

export function describeEvents(events: readonly GameEvent[]): string[] {
  return events.flatMap((event) => {
    const text = describeEvent(event);
    return text === null ? [] : [text];
  });
}
