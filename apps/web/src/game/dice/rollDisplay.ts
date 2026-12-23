import {
  COMPANION,
  COMPANION_ID,
  HERO_ID,
  type AttackResult,
  type CheckOutcome,
  type DamageResult,
  type GameEvent,
  type Modifier,
} from '@tiny-realms/engine';
import { fighterInfo, isEnemyId } from '../combat/enemyInfo';
import { ABILITY_NAMES, checkName } from '../text/labels';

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
  /** The number to reach, for d20 rolls. */
  readonly target: { readonly label: 'DC' | 'AC'; readonly value: number } | null;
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

const MODIFIER_LABELS: Readonly<Record<string, string>> = {
  ...ABILITY_NAMES,
  attack_bonus: 'attack bonus',
  healing: 'healing',
  companion: 'Mira',
};

function modifierRows(modifiers: readonly Modifier[]) {
  return modifiers.map((modifier) => ({
    label: MODIFIER_LABELS[modifier.source] ?? modifier.source,
    value: modifier.value,
  }));
}

const CHECK_VERDICT: Readonly<Record<CheckOutcome, { verdict: string; tone: RollTone }>> = {
  critical_success: { verdict: 'Critical success!', tone: 'critical-success' },
  success: { verdict: 'Success', tone: 'success' },
  failure: { verdict: 'Failure', tone: 'failure' },
  critical_failure: { verdict: 'Critical failure!', tone: 'critical-failure' },
};

const ATTACK_VERDICT: Readonly<
  Record<AttackResult['outcome'], { verdict: string; tone: RollTone }>
> = {
  critical_hit: { verdict: 'Critical hit!', tone: 'critical-success' },
  hit: { verdict: 'Hit', tone: 'success' },
  miss: { verdict: 'Miss', tone: 'failure' },
  critical_miss: { verdict: 'Critical miss!', tone: 'critical-failure' },
};

function damageRoll(title: string, damage: DamageResult, verdict: string): RollDisplay {
  return {
    title,
    stake: damage.rolls.length === 2 ? 'critical hit: double dice' : 'd6',
    die: 'd6',
    dice: damage.rolls,
    modifiers: damage.modifier === 0 ? [] : [{ label: 'modifier', value: damage.modifier }],
    total: damage.total,
    target: null,
    verdict,
    tone: 'neutral',
  };
}

function attackRolls(attack: AttackResult): RollDisplay[] {
  const byPlayer = attack.attackerId === HERO_ID;
  const byEnemy = isEnemyId(attack.attackerId);
  const attacker = fighterInfo(attack.attackerId).name;
  // Only with Mira there is more than one the enemies can go for.
  const onMira = attack.targetId === COMPANION_ID ? 'on Mira, ' : '';
  const { verdict, tone } = ATTACK_VERDICT[attack.outcome];
  const rolls: RollDisplay[] = [
    {
      title: byPlayer ? 'Your attack' : `${attacker}'s attack`,
      stake: `${onMira}against AC ${attack.roll.target}`,
      die: 'd20',
      dice: [attack.roll.natural],
      modifiers: modifierRows(attack.roll.modifiers),
      total: attack.roll.total,
      target: { label: 'AC', value: attack.roll.target },
      verdict,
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
    const target = fighterInfo(attack.targetId).name;
    rolls.push(
      damageRoll(
        byPlayer ? 'Damage' : `${attacker}'s damage`,
        attack.damage,
        `${target}: ${attack.targetHp.current}/${attack.targetHp.max} HP`,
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
  const amount = `d6 + ${COMPANION.healing.modifier}`;
  const rolls: RollDisplay[] = [
    {
      title: "Mira's healing",
      stake: `DC ${check.target} · heals ${amount}`,
      die: 'd20',
      dice: [check.natural],
      modifiers: modifierRows(check.modifiers),
      total: check.total,
      target: { label: 'DC', value: check.target },
      ...CHECK_VERDICT[check.outcome],
    },
  ];
  if (roll) {
    rolls.push({
      ...damageRoll('Healing', roll, `Health: ${hp.current}/${hp.max}`),
      stake: roll.rolls.length === 2 ? `critical success: 2${amount}` : amount,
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
        return [
          {
            title: checkName(event.purpose),
            stake: `${ABILITY_NAMES[check.ability]}, DC ${check.target}`,
            die: 'd20',
            dice: [check.natural],
            modifiers: modifierRows(check.modifiers),
            total: check.total,
            target: { label: 'DC', value: check.target },
            ...CHECK_VERDICT[check.outcome],
          },
        ];
      }
      case 'attack': {
        const rolls = attackRolls(event.attack);
        if (enemyAttacks.length < 2 || !enemyAttacks.includes(event)) return rolls;
        return rolls.map((roll) => ({ ...roll, movesOn: true }));
      }
      case 'healed':
        return [
          {
            ...damageRoll(
              'Healing potion',
              event.roll,
              `Health: ${event.hp.current}/${event.hp.max}`,
            ),
            stake: 'd6 + 2',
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
