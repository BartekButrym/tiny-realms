import type {
  AttackResult,
  CheckOutcome,
  DamageResult,
  GameEvent,
  Modifier,
} from '@tiny-realms/engine';
import { ABILITY_NAMES } from '../text/labels';

/**
 * What the dice panel shows for one roll (GDD 11.1): what is rolled and against what, the dice,
 * the modifiers, the total and the verdict. Built from engine events, so it only displays
 * results the engine has already decided.
 */
export type RollTone = 'critical-success' | 'success' | 'failure' | 'critical-failure' | 'neutral';

export type RollDisplay = {
  readonly title: string;
  /** The stake: "Charyzma, ST 12", "przeciw KP 12". */
  readonly stake: string;
  readonly die: 'd20' | 'd6';
  /** The faces rolled: one d20, or one or two d6. */
  readonly dice: readonly number[];
  readonly modifiers: readonly { readonly label: string; readonly value: number }[];
  readonly total: number;
  /** The number to reach, for d20 rolls. */
  readonly target: { readonly label: 'ST' | 'KP'; readonly value: number } | null;
  readonly verdict: string;
  readonly tone: RollTone;
  /** For attack rolls: who swings and whether it lands, so the scene can animate the blow. */
  readonly strike?: { readonly attacker: CombatSide; readonly hit: boolean };
};

export type CombatSide = 'player' | 'goblin';

const MODIFIER_LABELS: Readonly<Record<string, string>> = {
  ...ABILITY_NAMES,
  goblin_attack: 'premia goblina',
};

function modifierRows(modifiers: readonly Modifier[]) {
  return modifiers.map((modifier) => ({
    label: MODIFIER_LABELS[modifier.source] ?? modifier.source,
    value: modifier.value,
  }));
}

const CHECK_VERDICT: Readonly<Record<CheckOutcome, { verdict: string; tone: RollTone }>> = {
  critical_success: { verdict: 'Krytyczny sukces!', tone: 'critical-success' },
  success: { verdict: 'Sukces', tone: 'success' },
  failure: { verdict: 'Porażka', tone: 'failure' },
  critical_failure: { verdict: 'Krytyczna porażka!', tone: 'critical-failure' },
};

const ATTACK_VERDICT: Readonly<
  Record<AttackResult['outcome'], { verdict: string; tone: RollTone }>
> = {
  critical_hit: { verdict: 'Krytyczne trafienie!', tone: 'critical-success' },
  hit: { verdict: 'Trafienie', tone: 'success' },
  miss: { verdict: 'Pudło', tone: 'failure' },
  critical_miss: { verdict: 'Krytyczne pudło!', tone: 'critical-failure' },
};

const CHECK_TITLES = {
  persuade_goblin: 'Perswazja',
  steal_amulet: 'Kradzież',
  flee: 'Ucieczka',
} as const;

function damageRoll(title: string, damage: DamageResult, verdict: string): RollDisplay {
  return {
    title,
    stake: damage.rolls.length === 2 ? 'krytyczne trafienie: podwójne kości' : 'k6',
    die: 'd6',
    dice: damage.rolls,
    modifiers: damage.modifier === 0 ? [] : [{ label: 'modyfikator', value: damage.modifier }],
    total: damage.total,
    target: null,
    verdict,
    tone: 'neutral',
  };
}

function attackRolls(attack: AttackResult): RollDisplay[] {
  const byPlayer = attack.attackerId === 'player';
  const { verdict, tone } = ATTACK_VERDICT[attack.outcome];
  const rolls: RollDisplay[] = [
    {
      title: byPlayer ? 'Twój atak' : 'Atak goblina',
      stake: `przeciw KP ${attack.roll.target}`,
      die: 'd20',
      dice: [attack.roll.natural],
      modifiers: modifierRows(attack.roll.modifiers),
      total: attack.roll.total,
      target: { label: 'KP', value: attack.roll.target },
      verdict,
      // The goblin hitting the hero is bad news, whatever the dice say about the goblin.
      tone: byPlayer ? tone : invert(tone),
      strike: { attacker: byPlayer ? 'player' : 'goblin', hit: attack.damage !== null },
    },
  ];
  if (attack.damage) {
    const target = byPlayer ? 'Goblin' : 'Ty';
    rolls.push(
      damageRoll(
        byPlayer ? 'Obrażenia' : 'Obrażenia od goblina',
        attack.damage,
        `${target}: ${attack.targetHp.current}/${attack.targetHp.max} PŻ`,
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

/** Whether an event is shown by the dice panel (its text is then left out of the dialogue). */
export function isRollEvent(event: GameEvent): boolean {
  return event.type === 'ability_check' || event.type === 'attack' || event.type === 'healed';
}

/** The rolls to show for a list of engine events, in the order they happened. */
export function rollsFromEvents(events: readonly GameEvent[]): RollDisplay[] {
  return events.flatMap((event): RollDisplay[] => {
    switch (event.type) {
      case 'ability_check': {
        const { check } = event;
        return [
          {
            title: CHECK_TITLES[event.purpose],
            stake: `${ABILITY_NAMES[check.ability]}, ST ${check.target}`,
            die: 'd20',
            dice: [check.natural],
            modifiers: modifierRows(check.modifiers),
            total: check.total,
            target: { label: 'ST', value: check.target },
            ...CHECK_VERDICT[check.outcome],
          },
        ];
      }
      case 'attack':
        return attackRolls(event.attack);
      case 'healed':
        return [
          {
            ...damageRoll(
              'Mikstura lecząca',
              event.roll,
              `Zdrowie: ${event.hp.current}/${event.hp.max}`,
            ),
            stake: 'k6 + 2',
            tone: 'success',
          },
        ];
      default:
        return [];
    }
  });
}
