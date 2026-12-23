import {
  COMPANION_ID,
  HERO_ID,
  type AttackResult,
  type D20Result,
  type DamageResult,
  type GameEvent,
  type RejectionReason,
} from '@tiny-realms/engine';
import { texts } from '../../i18n/texts';
import { countKinds, enemyInfo, fighterName } from '../combat/enemyInfo';
import { questTexts } from '../quests/questTexts';
import { abilityName, checkName, healthLabel, itemsLabel, restPlaceName, signed } from './labels';

/**
 * Turns engine events into sentences for the dialogue and the event log. Rolls show the
 * whole sum (die, modifiers, total, target), so the math is never hidden (GDD 11.1). Pure:
 * the text only describes what the engine already decided.
 */

/** Why something cannot be done now. */
export const rejectionText = (reason: RejectionReason): string => texts().events.rejections[reason];

/** "d20 14 +1 = 15" (modifiers left out when there are none). */
function rollSum(roll: D20Result): string {
  const { d20 } = texts().labels.dice;
  if (roll.modifiers.length === 0) return `${d20} ${roll.natural}`;
  return `${d20} ${roll.natural} ${signed(roll.modifierTotal)} = ${roll.total}`;
}

/** "d6 4 +2 = 6", "2d6 3+5 = 8". */
function damageSum(damage: DamageResult): string {
  const { d6 } = texts().labels.dice;
  const dice = damage.rolls.length === 1 ? d6 : `${damage.rolls.length}${d6}`;
  const faces = damage.rolls.join('+');
  const modifier = damage.modifier === 0 ? '' : ` ${signed(damage.modifier)}`;
  return `${dice} ${faces}${modifier} = ${damage.total}`;
}

/** The verdict ends the sentence: "hit.", but "critical hit!". */
const ended = (verdict: string): string => (verdict.endsWith('!') ? verdict : `${verdict}.`);

/** "d20 14 +2 = 16 against AC 12". */
const rollAgainst = (roll: D20Result, target: 'ac' | 'dc'): string => {
  const { labels } = texts();
  return `${rollSum(roll)} ${labels.against} ${labels[target]} ${roll.target}`;
};

function describeAttacker({ attackerId, targetId }: AttackResult): string {
  const { events, enemies } = texts();
  if (attackerId === HERO_ID) return events.youAttack;
  if (attackerId === COMPANION_ID) return events.miraAttacks;
  const enemy = enemyInfo(attackerId);
  return targetId === COMPANION_ID ? enemies.attacksMira(enemy) : enemies.attacks(enemy);
}

function describeAttack(attack: AttackResult): string {
  const { events, labels } = texts();
  const verdict = ended(events.attackOutcomes[attack.outcome]);
  const parts = [`${describeAttacker(attack)}: ${rollAgainst(attack.roll, 'ac')} — ${verdict}`];
  if (attack.damage) {
    const { current, max } = attack.targetHp;
    parts.push(
      `${events.damage}: ${damageSum(attack.damage)}. ${fighterName(attack.targetId)}: ${current}/${max} ${labels.hp}.`,
    );
  }
  return parts.join(' ');
}

function describeQuestStatus(
  event: Extract<GameEvent, { type: 'quest_status_changed' }>,
): string | null {
  const { title, started, ready, completed } = questTexts(event.questId);
  const { quest } = texts().events;
  switch (event.to) {
    case 'locked':
    case 'available':
      // The hero has to hear of it first.
      return null;
    case 'active':
      return quest(title, started);
    case 'ready_to_turn_in':
      return quest(title, ready);
    case 'completed':
      return quest(title, completed);
  }
}

/** One sentence per event, or null for events that need no text of their own. */
export function describeEvent(event: GameEvent): string | null {
  const { events, enemies, labels } = texts();
  switch (event.type) {
    case 'action_rejected':
      return events.rejections[event.reason];
    case 'ability_check': {
      const { check } = event;
      return `${checkName(event.purpose)} (${abilityName(check.ability)}): ${rollAgainst(check, 'dc')} — ${labels.outcomes[check.outcome]}`;
    }
    case 'attack':
      return describeAttack(event.attack);
    case 'combat_started':
      return event.reason === 'ambush'
        ? enemies.ambush(countKinds(event.enemies))
        : events.fightStarts[event.reason];
    case 'enemy_fallen':
      return enemies.falls(enemyInfo(event.enemyId));
    case 'combat_ended':
      switch (event.outcome) {
        case 'victory':
          // With one enemy its fall has said it all.
          return event.enemies.length === 1 ? null : events.fightWon;
        case 'defeat':
          return events.defeat;
        case 'fled':
          return events.fled;
      }
      break;
    case 'enemy_disposition_changed':
      return enemies.becomes(enemyInfo(event.enemyId), event.to);
    case 'item_added':
      return events.itemAdded(itemsLabel(event.itemId, event.quantity));
    case 'item_removed':
      return events.itemRemoved(itemsLabel(event.itemId, event.quantity));
    case 'coins_added':
      return events.coinsAdded(event.amount);
    case 'coins_removed':
      return events.coinsRemoved(event.amount);
    case 'xp_gained':
      return events.xpGained(event.amount);
    case 'level_up':
      return `${events.levelUp(event.level, event.points)} ${healthLabel(event.hp)}.`;
    case 'ability_increased': {
      const health = event.ability === 'constitution' ? ` ${healthLabel(event.hp)}.` : '';
      return `${events.abilityRises(event.ability, signed(event.value))}${health}`;
    }
    case 'chest_opened':
      return events.chestOpened;
    case 'healed':
      return `${events.potion}: ${damageSum(event.roll)} ${labels.hp}. ${healthLabel(event.hp)}.`;
    case 'quest_status_changed':
      return describeQuestStatus(event);
    case 'quest_objective_progressed': {
      const { title, objectives } = questTexts(event.questId);
      const text = objectives[event.objectiveId]?.text ?? event.objectiveId;
      return events.quest(title, `${text} (${event.current}/${event.required})`);
    }
    case 'companion_joined':
      return events.miraJoins;
    case 'companion_left':
      return events.miraLeaves;
    case 'companion_guarding':
      return events.miraGuards(signed(event.armorClassBonus));
    case 'companion_fallen':
      return events.miraFalls;
    case 'companion_revived':
      return `${events.miraRevived}: ${event.hp.current}/${event.hp.max} ${labels.hp}.`;
    case 'companion_healing': {
      const { check, roll, hp } = event;
      const verdict = `${events.miraHeals}: ${rollAgainst(check, 'dc')} — ${ended(labels.outcomes[check.outcome])}`;
      return roll
        ? `${verdict} ${events.healing}: ${damageSum(roll)} ${labels.hp}. ${healthLabel(hp)}.`
        : verdict;
    }
    case 'talked_to':
    case 'place_reached':
    case 'flag_set':
      return null;
    case 'player_defeated':
      return null;
    case 'rested':
      return `${events.rested(restPlaceName(event.place))} ${healthLabel(event.hp)}.`;
    case 'woke_up':
      return `${events.wokeUp(restPlaceName(event.place))} ${healthLabel(event.hp)}.`;
  }
}

export function describeEvents(events: readonly GameEvent[]): string[] {
  return events.flatMap((event) => {
    const text = describeEvent(event);
    return text === null ? [] : [text];
  });
}
