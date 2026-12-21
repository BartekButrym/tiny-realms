import {
  FLEE_DIFFICULTY_CLASS,
  goblinCombatant,
  isActionAllowed,
  playerCombatant,
  type CombatEndReason,
  type GameState,
  type HitPoints,
} from '@tiny-realms/engine';
import { ABILITY_NAMES, signed } from '../text/labels';

/**
 * What the combat panel shows (GDD 4.3): both sides, the round and the actions with their
 * math, then the result once the fight is over. Built from the rules state; picking an
 * option only ever names an engine action.
 */
export type CombatChoiceEffect =
  | { readonly type: 'action'; readonly action: { readonly type: 'attack' | 'flee' } }
  /** Leave the result screen and walk on. */
  | { readonly type: 'dismiss' }
  | { readonly type: 'restart' };

export type CombatChoice = {
  readonly label: string;
  /** The dice behind the option: "k20 +2 przeciw KP 12 · obrażenia k6 +2". */
  readonly detail: string | null;
  readonly effect: CombatChoiceEffect;
};

export type CombatantCard = {
  readonly id: 'player' | 'goblin';
  readonly name: string;
  readonly hp: HitPoints;
  readonly armorClass: number;
};

export const COMBAT_RESULT_TITLES: Readonly<Record<CombatEndReason, string>> = {
  victory: 'Zwycięstwo!',
  fled: 'Udało ci się uciec',
  defeat: 'Porażka',
};

export function combatantCards(state: GameState): readonly CombatantCard[] {
  return [
    {
      id: 'player',
      name: 'Ty',
      hp: state.player.hp,
      armorClass: playerCombatant(state).armorClass,
    },
    {
      id: 'goblin',
      name: 'Goblin',
      hp: state.goblin.hp,
      armorClass: goblinCombatant(state).armorClass,
    },
  ];
}

function attackDetail(state: GameState): string {
  const hero = playerCombatant(state);
  const toHit = hero.attackModifiers.reduce((sum, modifier) => sum + modifier.value, 0);
  const damage = hero.damageModifier === 0 ? '' : ` ${signed(hero.damageModifier)}`;
  return `k20 ${signed(toHit)} przeciw KP ${goblinCombatant(state).armorClass} · obrażenia k6${damage}`;
}

/**
 * The options of the combat panel: attack and flee while the fight is on, then a way out of
 * the result screen (after a defeat only a restart).
 */
export function combatChoices(
  state: GameState,
  result: CombatEndReason | null,
): readonly CombatChoice[] {
  if (result === 'defeat') {
    return [{ label: 'Zacznij od nowa', detail: null, effect: { type: 'restart' } }];
  }
  if (result !== null) return [{ label: 'Dalej', detail: null, effect: { type: 'dismiss' } }];

  const choices: CombatChoice[] = [];
  if (isActionAllowed(state, { type: 'attack' })) {
    choices.push({
      label: 'Atak',
      detail: attackDetail(state),
      effect: { type: 'action', action: { type: 'attack' } },
    });
  }
  if (isActionAllowed(state, { type: 'flee' })) {
    choices.push({
      label: 'Ucieczka',
      detail: `${ABILITY_NAMES.dexterity}, ST ${FLEE_DIFFICULTY_CLASS}`,
      effect: { type: 'action', action: { type: 'flee' } },
    });
  }
  return choices;
}
