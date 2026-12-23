import {
  COMPANION,
  COMPANION_ID,
  HERO_ID,
  type AttackResult,
  type CheckOutcome,
  type D20Result,
  type DamageResult,
  type GameEvent,
  type Modifier,
} from '@tiny-realms/engine';
import { textFor } from '../../i18n/script';
import { texts } from '../../i18n/texts';
import { fighterName, isEnemyId } from '../combat/enemyInfo';
import { checkLabel, checkName, healthLabel } from '../text/labels';

/**
 * What the dice panel shows for one roll (GDD 11.1): what is rolled and against what, the dice,
 * the modifiers, the total and the verdict. Built from engine events, so it only displays
 * results the engine has already decided.
 */
export type RollTone = 'critical-success' | 'success' | 'failure' | 'critical-failure' | 'neutral';

export type RollDisplay = {
  readonly title: string;
  /** The stake: "Charisma, DC 12", "against AC 12". */
  readonly stake: string;
  readonly die: 'd20' | 'd6';
  /** The faces rolled: one d20, or one or two d6. */
  readonly dice: readonly number[];
  readonly modifiers: readonly { readonly label: string; readonly value: number }[];
  readonly total: number;
  /** The number to reach, for d20 rolls: "DC" or "AC". */
  readonly target: { readonly label: string; readonly value: number } | null;
  readonly verdict: string;
  readonly tone: RollTone;
  /** For attack rolls: who swings at whom and whether it lands, so the scene can animate the blow. */
  readonly strike?: {
    readonly attacker: string;
    readonly target: string;
    readonly hit: boolean;
  };
  /** One of many rolls of the enemies: once seen, the panel moves on to the next one by itself. */
  readonly movesOn?: true;
};

function modifierRows(modifiers: readonly Modifier[]) {
  const { labels, ui } = texts();
  return modifiers.map(({ source, value }) => ({
    label: textFor(labels.abilities, source) ?? textFor(ui.dice.sources, source) ?? source,
    value,
  }));
}

const CHECK_TONES: Readonly<Record<CheckOutcome, RollTone>> = {
  critical_success: 'critical-success',
  success: 'success',
  failure: 'failure',
  critical_failure: 'critical-failure',
};

const ATTACK_TONES: Readonly<Record<AttackResult['outcome'], RollTone>> = {
  critical_hit: 'critical-success',
  hit: 'success',
  miss: 'failure',
  critical_miss: 'critical-failure',
};

/** The d20 of a check: the die, what is added, the number to reach and how it went. */
function checkRoll(title: string, stake: string, check: D20Result & { outcome: CheckOutcome }) {
  return {
    title,
    stake,
    die: 'd20',
    dice: [check.natural],
    modifiers: modifierRows(check.modifiers),
    total: check.total,
    target: { label: texts().labels.dc, value: check.target },
    verdict: texts().ui.dice.checks[check.outcome],
    tone: CHECK_TONES[check.outcome],
  } satisfies RollDisplay;
}

function damageRoll(title: string, damage: DamageResult, verdict: string): RollDisplay {
  const { labels, ui } = texts();
  return {
    title,
    stake: damage.rolls.length === 2 ? ui.dice.criticalHit : labels.dice.d6,
    die: 'd6',
    dice: damage.rolls,
    modifiers: damage.modifier === 0 ? [] : [{ label: ui.dice.modifier, value: damage.modifier }],
    total: damage.total,
    target: null,
    verdict,
    tone: 'neutral',
  };
}

function attackRolls(attack: AttackResult): RollDisplay[] {
  const byPlayer = attack.attackerId === HERO_ID;
  const byEnemy = isEnemyId(attack.attackerId);
  const attacker = fighterName(attack.attackerId);
  const { labels, ui } = texts();
  const words = ui.dice;
  // Only with Mira there is more than one the enemies can go for.
  const onMira = attack.targetId === COMPANION_ID ? `${words.onMira}, ` : '';
  const tone = ATTACK_TONES[attack.outcome];
  const rolls: RollDisplay[] = [
    {
      title: byPlayer ? words.yourAttack : words.attackOf(attacker),
      stake: `${onMira}${labels.against} ${labels.ac} ${attack.roll.target}`,
      die: 'd20',
      dice: [attack.roll.natural],
      modifiers: modifierRows(attack.roll.modifiers),
      total: attack.roll.total,
      target: { label: labels.ac, value: attack.roll.target },
      verdict: words.attacks[attack.outcome],
      // An enemy who hits is bad news, whatever the dice say about the enemy.
      tone: byEnemy ? invert(tone) : tone,
      strike: {
        attacker: attack.attackerId,
        target: attack.targetId,
        hit: attack.damage !== null,
      },
    },
  ];
  if (attack.damage) {
    const target = fighterName(attack.targetId);
    rolls.push(
      damageRoll(
        byPlayer ? words.damage : words.damageOf(attacker),
        attack.damage,
        `${target}: ${attack.targetHp.current}/${attack.targetHp.max} ${labels.hp}`,
      ),
    );
  }
  return rolls;
}

function invert(tone: RollTone): RollTone {
  switch (tone) {
    case 'critical-success':
      return 'critical-failure';
    case 'success':
      return 'failure';
    case 'failure':
      return 'success';
    case 'critical-failure':
      return 'critical-success';
    case 'neutral':
      return 'neutral';
  }
}

/** Mira's attempt to heal: the check with what is at stake, and then how much it gives back. */
function healingRolls({
  check,
  roll,
  hp,
}: Extract<GameEvent, { type: 'companion_healing' }>): RollDisplay[] {
  const { labels, ui } = texts();
  const words = ui.dice;
  const amount = `${labels.dice.d6} + ${COMPANION.healing.modifier}`;
  const stake = `${labels.dc} ${check.target} · ${words.heals} ${amount}`;
  const rolls: RollDisplay[] = [checkRoll(words.miraHeals, stake, check)];
  if (roll) {
    rolls.push({
      ...damageRoll(words.healing, roll, healthLabel(hp)),
      stake: roll.rolls.length === 2 ? `${words.criticalSuccess}: 2${amount}` : amount,
      tone: 'success',
    });
  }
  return rolls;
}

const ROLL_EVENTS: ReadonlySet<GameEvent['type']> = new Set([
  'ability_check',
  'attack',
  'healed',
  'companion_healing',
]);

/** Whether an event is shown by the dice panel (its text is then left out of the dialogue). */
export function isRollEvent(event: GameEvent): boolean {
  return ROLL_EVENTS.has(event.type);
}

/** The rolls to show for a list of engine events, in the order they happened. */
export function rollsFromEvents(events: readonly GameEvent[]): RollDisplay[] {
  const enemyAttacks = events.filter(
    (event) => event.type === 'attack' && isEnemyId(event.attack.attackerId),
  );
  return events.flatMap((event): RollDisplay[] => {
    switch (event.type) {
      case 'ability_check': {
        const { check } = event;
        const stake = checkLabel(check.ability, check.target);
        return [checkRoll(checkName(event.purpose), stake, check)];
      }
      case 'attack': {
        const rolls = attackRolls(event.attack);
        if (enemyAttacks.length < 2 || !enemyAttacks.includes(event)) return rolls;
        return rolls.map((roll) => ({ ...roll, movesOn: true }));
      }
      case 'healed':
        return [
          {
            ...damageRoll(texts().ui.dice.potion, event.roll, healthLabel(event.hp)),
            stake: `${texts().labels.dice.d6} + 2`,
            tone: 'success',
          },
        ];
      case 'companion_healing':
        return healingRolls(event);
      default:
        return [];
    }
  });
}
