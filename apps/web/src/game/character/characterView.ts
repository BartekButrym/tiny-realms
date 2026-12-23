import {
  ABILITIES,
  ABILITY_CAP,
  isActionAllowed,
  playerCombatant,
  raiseAbility,
  type Ability,
  type GameState,
} from '@tiny-realms/engine';
import { texts } from '../../i18n/texts';
import { abilityName, signed } from '../text/labels';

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

/** The effects of a point, from the rules before and after it. */
function changes(state: GameState, ability: Ability): string[] {
  const { player } = state;
  const { labels, ui } = texts();
  const words = ui.character;
  const raised = raiseAbility(player, ability);
  const roll = `${signed(player.stats[ability])} → ${signed(raised.stats[ability])}`;
  switch (ability) {
    case 'strength':
      return [`${words.attackAndDamage} ${roll}`];
    case 'dexterity': {
      const after = playerCombatant({ ...state, player: raised }).armorClass;
      return [
        `${labels.ac} ${playerCombatant(state).armorClass} → ${after}`,
        `${words.theftAndEscape} ${roll}`,
      ];
    }
    case 'charisma':
      return [`${words.persuasion} ${roll}`];
    case 'constitution':
      return [`${words.maxHealth} ${player.hp.max} → ${raised.hp.max}`];
  }
}

/** The abilities in the order of their number keys. */
export function abilityViews(state: GameState): readonly AbilityView[] {
  return ABILITIES.map((id) => ({
    id,
    name: abilityName(id),
    value: signed(state.player.stats[id]),
    affects: texts().ui.character.affects[id],
    preview: isActionAllowed(state, { type: 'spend_ability_point', ability: id })
      ? changes(state, id)
      : null,
    atCap: state.player.stats[id] >= ABILITY_CAP,
  }));
}
