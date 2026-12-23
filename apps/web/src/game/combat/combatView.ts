import {
  COMPANION,
  COMPANION_ID,
  FLEE_DIFFICULTY_CLASS,
  HERO_ID,
  actionRejection,
  companionCombatant,
  enemyCombatant,
  isEnemyStanding,
  isInCombat,
  type EnemyId,
  playerCombatant,
  type CombatEndReason,
  type CombatState,
  type Combatant,
  type GameAction,
  type GameState,
  type HitPoints,
} from '@tiny-realms/engine';
import { rejectionText } from '../text/describeEvent';
import { ABILITY_NAMES, REST_PLACE_NAMES, signed } from '../text/labels';
import { describeGroup, enemyInfo, fighterInfo } from './enemyInfo';

/**
 * What the combat panel shows (GDD 4.3; docs/EXPANSION.md, section 11): both sides, whose turn it
 * is and the actions with their math, then the result once the fight is over. Built from the rules
 * state; picking an option only ever names an engine action.
 */
export type CombatChoiceEffect =
  | {
      readonly type: 'action';
      readonly action: Extract<
        GameAction,
        { readonly type: 'attack' | 'flee' | 'companion_guard' | 'companion_heal' }
      >;
    }
  /** Leave the result screen and walk on. */
  | { readonly type: 'dismiss' }
  /** After a defeat. */
  | { readonly type: 'wake_up' };

export type CombatChoice = {
  readonly key: string;
  readonly label: string;
  /** The dice behind the option: "d20 +2 · damage d6 +2"; the AC is on the card of the enemy. */
  readonly detail: string | null;
  /**
   * False for an enemy that is down (it keeps its key, so the others do not change theirs) and for a
   * healing that is not possible now, whose detail then says why.
   */
  readonly available: boolean;
  readonly effect: CombatChoiceEffect;
};

export type CombatantCard = {
  readonly id: string;
  readonly name: string;
  readonly hp: HitPoints;
  readonly armorClass: number;
};

export type TurnOrderEntry = {
  readonly id: string;
  readonly name: string;
  readonly state: 'now' | 'waits' | 'down';
};

export const FLEE_KEY = 'F';
export const GUARD_KEY = 'G';
export const HEAL_KEY = 'H';

export const COMBAT_RESULT_TITLES: Readonly<Record<CombatEndReason, string>> = {
  victory: 'Victory!',
  fled: 'You got away',
  defeat: 'Defeat',
};

/** "Fight with 2 crabs": all who were there when it began. */
export function fightTitle({ enemies }: CombatState): string {
  return `Fight with ${describeGroup(enemies)}`;
}

/** The fighting numbers of somebody on the hero's side. */
const partyCombatant = (state: GameState, id: string): Combatant =>
  id === COMPANION_ID ? companionCombatant(state.companion) : playerCombatant(state);

const card = ({ id, hp, armorClass }: Combatant): CombatantCard => ({
  id,
  name: fighterInfo(id).name,
  hp,
  armorClass,
});

/** The cards of the hero's side and of the enemies, in the order they act. */
export function combatantCards(
  state: GameState,
  { party, enemies }: CombatState,
): { readonly party: readonly CombatantCard[]; readonly enemies: readonly CombatantCard[] } {
  return {
    party: party.map((id) => card(partyCombatant(state, id))),
    enemies: enemies.map((id) => card(enemyCombatant(state, id))),
  };
}

/** Whether an enemy needs its name over its head: it still stands, and fights beside others. */
export function isNamedInFight(state: GameState, id: EnemyId): boolean {
  const enemies = state.combat?.enemies ?? [];
  return enemies.length > 1 && enemies.includes(id) && isEnemyStanding(state, id);
}

/** Everybody in the order they act in a round (docs/EXPANSION.md, section 11). */
export function turnOrder(state: GameState, combat: CombatState): readonly TurnOrderEntry[] {
  const { party, enemies } = combatantCards(state, combat);
  return [...party, ...enemies].map(({ id, name, hp }) => ({
    id,
    name,
    state: hp.current === 0 ? 'down' : id === combat.turn ? 'now' : 'waits',
  }));
}

/** "Your turn", "Mira's turn". */
export const turnTitle = ({ turn }: CombatState): string =>
  turn === HERO_ID ? 'Your turn' : `${fighterInfo(turn).name}'s turn`;

function attackDetail({ attackModifiers, damageModifier }: Combatant): string {
  const toHit = attackModifiers.reduce((sum, modifier) => sum + modifier.value, 0);
  const damage = damageModifier === 0 ? '' : ` ${signed(damageModifier)}`;
  return `d20 ${signed(toHit)} · damage d6${damage}`;
}

/** What only the hero can do in a fight. */
const HERO_CHOICES: readonly CombatChoice[] = [
  {
    key: FLEE_KEY,
    label: 'Flee',
    detail: `${ABILITY_NAMES.dexterity}, DC ${FLEE_DIFFICULTY_CLASS}`,
    available: true,
    effect: { type: 'action', action: { type: 'flee' } },
  },
];

/** What only Mira can do in a fight: both are for the hero. */
function companionChoices(state: GameState): readonly CombatChoice[] {
  const { bonus, difficultyClass, modifier } = COMPANION.healing;
  const attempts = `${state.companion.healingAttempts} of ${COMPANION.healingAttempts} left`;
  const heal = { type: 'companion_heal' } as const;
  const refusal = actionRejection(state, heal);
  return [
    {
      key: GUARD_KEY,
      label: 'Guard',
      detail: `your AC ${signed(COMPANION.guardBonus)} until the end of the round`,
      available: true,
      effect: { type: 'action', action: { type: 'companion_guard' } },
    },
    {
      key: HEAL_KEY,
      label: 'Heal',
      detail: refusal
        ? rejectionText(refusal)
        : `d20 ${signed(bonus)}, DC ${difficultyClass} · heals d6 ${signed(modifier)} · ${attempts}`,
      available: refusal === null,
      effect: { type: 'action', action: heal },
    },
  ];
}

/**
 * The options of the combat panel. In a fight: an attack for every enemy, whose keys are their
 * places in the list, and then what only the hero or only Mira can do, each with a key of its own.
 * Afterwards: the way out of the
 * result, which after a defeat is waking up.
 */
export function combatChoices(
  state: GameState,
  result: CombatEndReason | null,
): readonly CombatChoice[] {
  const only = { key: '1', available: true };
  if (result === 'defeat') {
    const detail = `${REST_PLACE_NAMES[state.restPlace]}, with half of your health`;
    return [{ ...only, label: 'Wake up', detail, effect: { type: 'wake_up' } }];
  }
  if (result !== null) {
    return [{ ...only, label: 'Continue', detail: null, effect: { type: 'dismiss' } }];
  }
  if (!state.combat || !isInCombat(state)) return [];
  const { turn } = state.combat;
  const attack = attackDetail(partyCombatant(state, turn));

  return [
    ...state.combat.enemies.map((targetId, index): CombatChoice => ({
      key: String(index + 1),
      label: `Attack ${enemyInfo(targetId).inText}`,
      detail: attack,
      available: isEnemyStanding(state, targetId),
      effect: { type: 'action', action: { type: 'attack', targetId } },
    })),
    ...(turn === COMPANION_ID ? companionChoices(state) : HERO_CHOICES),
  ];
}
