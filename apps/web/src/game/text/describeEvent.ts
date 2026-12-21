import type {
  AttackResult,
  CheckPurpose,
  D20Result,
  DamageResult,
  GameEvent,
  RejectionReason,
} from '@tiny-realms/engine';
import {
  ABILITY_NAMES,
  ITEM_NAMES,
  OUTCOME_NAMES,
  QUEST_STATUS_TEXT,
  QUEST_TITLE,
  coinsLabel,
  signed,
} from './labels';

/**
 * Turns engine events into English sentences for the dialogue and the event log. Rolls show the
 * whole sum (die, modifiers, total, target), so the math is never hidden (GDD 11.1). Pure:
 * the text only describes what the engine already decided.
 */

const CHECK_NAMES: Readonly<Record<CheckPurpose, string>> = {
  persuade_goblin: 'Persuasion',
  steal_amulet: 'Theft',
  flee: 'Escape',
};

const REJECTION_TEXT: Readonly<Record<RejectionReason, string>> = {
  game_over: 'The adventure is over.',
  in_combat: 'Not now: you are in a fight!',
  not_in_combat: 'You are not fighting anyone.',
  quest_already_started: 'You already promised to help the ranger.',
  quest_not_started: 'The ranger has not asked for your help yet.',
  quest_already_completed: 'The amulet is already back with the ranger.',
  missing_amulet: 'You do not have the amulet.',
  chest_already_opened: 'The chest is already empty.',
  inventory_full: 'That will not fit in your pack.',
  goblin_defeated: 'The goblin is defeated.',
  goblin_has_no_amulet: 'The goblin no longer has the amulet.',
  goblin_hostile: 'The goblin will not listen to you.',
  missing_item: 'You do not have that item.',
  item_not_usable: 'That cannot be used.',
  full_health: 'You are at full health.',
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

/** One sentence per event, or null for events that need no text of their own. */
export function describeEvent(event: GameEvent): string | null {
  switch (event.type) {
    case 'action_rejected':
      return REJECTION_TEXT[event.reason];
    case 'ability_check': {
      const { check } = event;
      return `${CHECK_NAMES[event.purpose]} (${ABILITY_NAMES[check.ability]}): ${rollSum(check)} against DC ${check.target} — ${OUTCOME_NAMES[check.outcome]}`;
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
    case 'chest_opened':
      return 'The lid creaks and gives way.';
    case 'healed':
      return `You drink the potion: ${damageSum(event.roll)} HP. Health: ${event.hp.current}/${event.hp.max}.`;
    case 'quest_status_changed':
      return `Quest "${QUEST_TITLE}": ${QUEST_STATUS_TEXT[event.to]}`;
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
