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
 * Turns engine events into Polish sentences for the dialogue and the event log. Rolls show the
 * whole sum (die, modifiers, total, target), so the math is never hidden (GDD 11.1). Pure:
 * the text only describes what the engine already decided.
 */

const CHECK_NAMES: Readonly<Record<CheckPurpose, string>> = {
  persuade_goblin: 'Perswazja',
  steal_amulet: 'Kradzież',
  flee: 'Ucieczka',
};

const REJECTION_TEXT: Readonly<Record<RejectionReason, string>> = {
  game_over: 'Przygoda dobiegła końca.',
  in_combat: 'Nie teraz — trwa walka!',
  not_in_combat: 'Nie walczysz z nikim.',
  quest_already_started: 'Już obiecałeś pomoc leśniczemu.',
  quest_not_started: 'Leśniczy jeszcze nie prosił cię o pomoc.',
  quest_already_completed: 'Amulet wrócił już do leśniczego.',
  missing_amulet: 'Nie masz amuletu.',
  chest_already_opened: 'Skrzynia jest już pusta.',
  inventory_full: 'Nie zmieścisz tego w plecaku.',
  goblin_defeated: 'Goblin jest pokonany.',
  goblin_has_no_amulet: 'Goblin nie ma już amuletu.',
  goblin_hostile: 'Goblin nie chce cię słuchać.',
  missing_item: 'Nie masz tego przedmiotu.',
  item_not_usable: 'Tego nie da się użyć.',
  full_health: 'Masz pełne zdrowie.',
};

/** "k20 14 +1 = 15" (modifiers left out when there are none). */
function rollSum(roll: D20Result): string {
  if (roll.modifiers.length === 0) return `k20 ${roll.natural}`;
  return `k20 ${roll.natural} ${signed(roll.modifierTotal)} = ${roll.total}`;
}

/** "k6 4 +2 = 6", "2k6 3+5 = 8". */
function damageSum(damage: DamageResult): string {
  const dice = damage.rolls.length === 1 ? 'k6' : `${damage.rolls.length}k6`;
  const faces = damage.rolls.join('+');
  const modifier = damage.modifier === 0 ? '' : ` ${signed(damage.modifier)}`;
  return `${dice} ${faces}${modifier} = ${damage.total}`;
}

function describeAttack(attack: AttackResult): string {
  const byPlayer = attack.attackerId === 'player';
  const who = byPlayer ? 'Atakujesz' : 'Goblin atakuje';
  const hit = attack.outcome === 'hit' || attack.outcome === 'critical_hit';
  const verdict = {
    critical_hit: 'krytyczne trafienie!',
    hit: 'trafienie',
    miss: 'pudło',
    critical_miss: 'krytyczne pudło!',
  }[attack.outcome];
  const end = verdict.endsWith('!') ? '' : '.';
  const parts = [
    `${who}: ${rollSum(attack.roll)} przeciw KP ${attack.roll.target} — ${verdict}${end}`,
  ];
  if (hit && attack.damage) {
    const target = byPlayer ? 'Goblin' : 'Ty';
    parts.push(
      `Obrażenia: ${damageSum(attack.damage)}. ${target}: ${attack.targetHp.current}/${attack.targetHp.max} PŻ.`,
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
      return `${CHECK_NAMES[event.purpose]} (${ABILITY_NAMES[check.ability]}): ${rollSum(check)} przeciw ST ${check.target} — ${OUTCOME_NAMES[check.outcome]}`;
    }
    case 'attack':
      return describeAttack(event.attack);
    case 'combat_started':
      return {
        player_attack: 'Dobywasz broni. Zaczyna się walka!',
        persuasion_backfired: 'Goblin wpada w szał i rzuca się na ciebie. Walka!',
        theft_noticed: 'Goblin przyłapuje cię na gorącym uczynku. Walka!',
      }[event.reason];
    case 'combat_ended':
      return {
        victory: 'Goblin pada pokonany.',
        defeat: 'Padasz na ziemię…',
        fled: 'Udaje ci się uciec. Goblin zostaje w ruinach.',
      }[event.outcome];
    case 'goblin_disposition_changed':
      return {
        friendly: 'Goblin patrzy na ciebie przyjaźniej.',
        neutral: 'Goblin uspokaja się.',
        hostile: 'Goblin jest teraz wrogi.',
      }[event.to];
    case 'item_added':
      return `Zdobywasz: ${ITEM_NAMES[event.itemId]} ×${event.quantity}.`;
    case 'item_removed':
      return `Ubywa: ${ITEM_NAMES[event.itemId]} ×${event.quantity}.`;
    case 'coins_added':
      return `Zdobywasz ${coinsLabel(event.amount)}.`;
    case 'chest_opened':
      return 'Wieko skrzypi i ustępuje.';
    case 'healed':
      return `Wypijasz miksturę: ${damageSum(event.roll)} PŻ. Zdrowie: ${event.hp.current}/${event.hp.max}.`;
    case 'quest_status_changed':
      return `Quest „${QUEST_TITLE}”: ${QUEST_STATUS_TEXT[event.to]}`;
    case 'player_defeated':
      return 'Koniec przygody.';
  }
}

export function describeEvents(events: readonly GameEvent[]): string[] {
  return events.flatMap((event) => {
    const text = describeEvent(event);
    return text === null ? [] : [text];
  });
}
