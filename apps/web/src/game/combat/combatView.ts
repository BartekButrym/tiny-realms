import {
  FLEE_DIFFICULTY_CLASS,
  HERO_ID,
  enemyCombatant,
  isActionAllowed,
  isEnemyStanding,
  playerCombatant,
  type CombatEndReason,
  type CombatState,
  type Combatant,
  type GameAction,
  type GameState,
  type HitPoints,
} from '@tiny-realms/engine';
import { ABILITY_NAMES, REST_PLACE_NAMES, signed } from '../text/labels';
import { describeGroup, enemyInfo } from './enemyInfo';

/**
 * What the combat panel shows (GDD 4.3; docs/EXPANSION.md, section 11): both sides, whose turn it
 * is and the actions with their math, then the result once the fight is over. Built from the rules
 * state; picking an option only ever names an engine action.
 */
export type CombatChoiceEffect =
  | {
      readonly type: 'action';
      readonly action: Extract<GameAction, { readonly type: 'attack' | 'flee' }>;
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
  /** False for an enemy that is down: it keeps its key, so the others do not change theirs. */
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

export const COMBAT_RESULT_TITLES: Readonly<Record<CombatEndReason, string>> = {
  victory: 'Victory!',
  fled: 'You got away',
  defeat: 'Defeat',
};

/** "Fight with 2 crabs": all who were there when it began. */
export function fightTitle({ enemies }: CombatState): string {
  return `Fight with ${describeGroup(enemies)}`;
}

const card = (name: string, { id, hp, armorClass }: Combatant): CombatantCard => ({
  id,
  name,
  hp,
  armorClass,
});

/** The cards of the hero's side and of the enemies, in the order they act. */
export function combatantCards(
  state: GameState,
  { party, enemies }: CombatState,
): { readonly party: readonly CombatantCard[]; readonly enemies: readonly CombatantCard[] } {
  return {
    party: party.filter((id) => id === HERO_ID).map(() => card('You', playerCombatant(state))),
    enemies: enemies.map((id) => card(enemyInfo(id).name, enemyCombatant(state, id))),
  };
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

function attackDetail(state: GameState): string {
  const hero = playerCombatant(state);
  const toHit = hero.attackModifiers.reduce((sum, modifier) => sum + modifier.value, 0);
  const damage = hero.damageModifier === 0 ? '' : ` ${signed(hero.damageModifier)}`;
  return `d20 ${signed(toHit)} · damage d6${damage}`;
}

/**
 * The options of the combat panel. In a fight: an attack for every enemy, whose keys are their
 * places in the list, and then the escape with a key of its own. Afterwards: the way out of the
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
  if (!state.combat || !isActionAllowed(state, { type: 'flee' })) return [];

  return [
    ...state.combat.enemies.map((targetId, index): CombatChoice => ({
      key: String(index + 1),
      label: `Attack ${enemyInfo(targetId).inText}`,
      detail: attackDetail(state),
      available: isEnemyStanding(state, targetId),
      effect: { type: 'action', action: { type: 'attack', targetId } },
    })),
    {
      key: FLEE_KEY,
      label: 'Flee',
      detail: `${ABILITY_NAMES.dexterity}, DC ${FLEE_DIFFICULTY_CLASS}`,
      available: true,
      effect: { type: 'action', action: { type: 'flee' } },
    },
  ];
}
