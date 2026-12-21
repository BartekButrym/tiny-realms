import {
  COMBAT_RESULT_TITLES,
  combatChoices,
  combatantCards,
  type CombatantCard,
} from '../game/combat/combatView';
import { isCombatShown, useGameStore } from '../store/gameStore';

function Combatant({ card }: { card: CombatantCard }) {
  const { current, max } = card.hp;
  const percent = max > 0 ? Math.round((current / max) * 100) : 0;
  return (
    <li className={`combatant combatant--${card.id}${current === 0 ? ' combatant--down' : ''}`}>
      <div className="combatant__header">
        <span className="combatant__name">{card.name}</span>
        <span className="combatant__ac" title="Klasa pancerza">
          KP {card.armorClass}
        </span>
      </div>
      <div
        className="hp-bar"
        role="meter"
        aria-label={`Punkty życia: ${card.name}`}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={current}
      >
        <div className="hp-bar__fill" style={{ width: `${percent}%` }} />
      </div>
      <span className="combatant__hp">
        {current}/{max} PŻ
      </span>
    </li>
  );
}

/**
 * The combat panel (GDD 4.3) in place of the dialogue: both sides with HP and armour class,
 * the round, and the actions with their dice. After the fight it shows the result: victory or
 * escape lead back to the forest, a defeat only to a restart. Like the dialogue, it waits for
 * the dice panel, and it never applies rules itself: an option names an engine action.
 */
export function CombatPanel() {
  const shown = useGameStore(isCombatShown);
  const rolling = useGameStore((state) => state.pendingRolls.length > 0);
  const rules = useGameStore((state) => state.rules);
  const result = useGameStore((state) => state.combatResult);
  const note = useGameStore((state) => state.combatNote);
  const choose = useGameStore((state) => state.chooseOption);

  if (!shown || rolling) return null;
  const title = result ? COMBAT_RESULT_TITLES[result] : 'Walka z goblinem';
  const choices = combatChoices(rules, result);

  return (
    <section
      className={`combat${result ? ` combat--${result}` : ''}`}
      role="dialog"
      aria-labelledby="combat-title"
    >
      <header className="combat__header">
        <h2 id="combat-title" className="combat__title">
          {title}
        </h2>
        {rules.combat && <span className="combat__round">Runda {rules.combat.round}</span>}
      </header>
      <ul className="combat__sides" aria-label="Strony walki">
        {combatantCards(rules).map((card) => (
          <Combatant key={card.id} card={card} />
        ))}
      </ul>
      {note.length > 0 && (
        <p className="combat__note" aria-live="polite">
          {note.join('\n')}
        </p>
      )}
      <ol className="combat__choices" aria-label="Akcje">
        {choices.map((choice, index) => (
          <li key={choice.label}>
            <button type="button" className="combat__choice" onClick={() => choose(index)}>
              <kbd>{index + 1}</kbd>
              <span className="combat__choice-label">{choice.label}</span>
              {choice.detail && <small className="combat__choice-detail">{choice.detail}</small>}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
