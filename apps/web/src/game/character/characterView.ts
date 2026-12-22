import {
  ABILITIES,
  ABILITY_CAP,
  isActionAllowed,
  playerCombatant,
  raiseAbility,
  type Ability,
  type GameState,
} from '@tiny-realms/engine';
import { ABILITY_NAMES, signed } from '../text/labels';

/** What the character panel shows about one ability. */
export type AbilityView = {
  readonly id: Ability;
  readonly name: string;
  readonly value: string;
  /** What it is good for in this game. */
  readonly affects: string;
  /** What a point would change, "AC 12 → 13"; null when none can be spent on it now. */
  readonly preview: readonly string[] | null;
  readonly atCap: boolean;
};

const AFFECTS: Readonly<Record<Ability, string>> = {
  strength: 'Attack rolls and damage in a fight.',
  dexterity: 'Armor class, stealing and escaping from a fight.',
  charisma: 'Persuading others.',
  constitution: 'Maximum health.',
};

/** The effects of a point, from the rules before and after it. */
function changes(state: GameState, ability: Ability): string[] {
  const { player } = state;
  const raised = raiseAbility(player, ability);
  const roll = `${signed(player.stats[ability])} → ${signed(raised.stats[ability])}`;
  switch (ability) {
    case 'strength':
      return [`Attack and damage ${roll}`];
    case 'dexterity': {
      const after = playerCombatant({ ...state, player: raised }).armorClass;
      return [`AC ${playerCombatant(state).armorClass} → ${after}`, `Theft and escape ${roll}`];
    }
    case 'charisma':
      return [`Persuasion ${roll}`];
    case 'constitution':
      return [`Max health ${player.hp.max} → ${raised.hp.max}`];
  }
}

/** The abilities in the order of their number keys. */
export function abilityViews(state: GameState): readonly AbilityView[] {
  return ABILITIES.map((id) => ({
    id,
    name: ABILITY_NAMES[id],
    value: signed(state.player.stats[id]),
    affects: AFFECTS[id],
    preview: isActionAllowed(state, { type: 'spend_ability_point', ability: id })
      ? changes(state, id)
      : null,
    atCap: state.player.stats[id] >= ABILITY_CAP,
  }));
}
