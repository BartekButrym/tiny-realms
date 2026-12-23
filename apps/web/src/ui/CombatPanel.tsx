import type { ReactNode } from 'react';
import {
  combatChoices,
  combatantCards,
  fightTitle,
  resultTitle,
  turnOrder,
  turnTitle,
  type CombatChoice,
  type CombatantCard,
  type TurnOrderEntry,
} from '../game/combat/combatView';
import { useTexts } from '../i18n/texts';
import { combatShown, isCombatShown, useGameStore } from '../store/gameStore';

function Combatant({
  card,
  acts = false,
  children,
}: {
  card: CombatantCard;
  acts?: boolean;
  children?: ReactNode;
}) {
  const { labels, ui } = useTexts();
  const { current, max } = card.hp;
  const percent = max > 0 ? Math.round((current / max) * 100) : 0;
  return (
    <li
      className={`combatant${current === 0 ? ' combatant--down' : ''}${acts ? ' combatant--acts' : ''}`}
    >
      <div className="combatant__header">
        <span className="combatant__name">{card.name}</span>
        <span className="combatant__ac" title={ui.combat.armorClass}>
          {labels.ac} {card.armorClass}
        </span>
      </div>
      <div className="combatant__health">
        <div
          className="hp-bar"
          role="meter"
          aria-label={`${ui.hitPoints}: ${card.name}`}
          aria-valuemin={0}
          aria-valuemax={max}
          aria-valuenow={current}
        >
          <div className="hp-bar__fill" style={{ width: `${percent}%` }} />
        </div>
        <span className="combatant__hp">
          {current === 0 ? ui.combat.down : `${current}/${max} ${labels.hp}`}
        </span>
      </div>
      {children}
    </li>
  );
}

function ChoiceButton({ choice, className }: { choice: CombatChoice; className: string }) {
  const choose = useGameStore((state) => state.chooseInCombat);
  return (
    <button
      type="button"
      className={className}
      onClick={() => choose(choice.key)}
      disabled={!choice.available}
    >
      <kbd>{choice.key}</kbd>
      <span className="combat__choice-label">{choice.label}</span>
      {choice.detail && <small className="combat__choice-detail">{choice.detail}</small>}
    </button>
  );
}

function TurnOrder({ order }: { order: readonly TurnOrderEntry[] }) {
  const words = useTexts().ui.combat;
  return (
    <ol className="turn-order" aria-label={words.turnOrder}>
      {order.map(({ id, name, state }) => (
        <li
          key={id}
          className={`turn-order__entry turn-order__entry--${state}`}
          aria-current={state === 'now' ? 'step' : undefined}
        >
          {name}
        </li>
      ))}
    </ol>
  );
}

/**
 * The combat panel (GDD 4.3; docs/EXPANSION.md, section 11) in place of the dialogue: the round and
 * whose turn it is, both sides with HP and armour class, and the actions with their dice. The card
 * of an enemy is the button that attacks it. After the fight it shows the result, and the way out
 * of it. Like the dialogue, it waits for the dice panel, and it never applies rules itself: an
 * option names an engine action.
 */
export function CombatPanel() {
  const shown = useGameStore(isCombatShown);
  const rolling = useGameStore((state) => state.pendingRolls.length > 0);
  const rules = useGameStore((state) => state.rules);
  const fight = useGameStore(combatShown);
  const result = useGameStore((state) => state.combatResult);
  const note = useGameStore((state) => state.combatNote);
  const words = useTexts().ui.combat;

  if (!shown || !fight || rolling) return null;
  const title = result ? resultTitle(result) : fightTitle(fight);
  const cards = combatantCards(rules, fight);
  const choices = combatChoices(rules, result);
  const attackOn = (id: string) =>
    choices.find(
      ({ available, effect }) =>
        available &&
        effect.type === 'action' &&
        effect.action.type === 'attack' &&
        effect.action.targetId === id,
    );
  const others = choices.filter(
    ({ effect }) => effect.type !== 'action' || effect.action.type !== 'attack',
  );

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
        <span className="combat__round">
          {`${words.round} ${fight.round}${result ? '' : ` · ${turnTitle(fight)}`}`}
        </span>
      </header>
      {!result && <TurnOrder order={turnOrder(rules, fight)} />}
      <div
        className={`combat__sides${cards.enemies.length + cards.party.length === 2 ? ' combat__sides--duel' : ''}`}
      >
        <ul className="combat__side" aria-label={words.yourSide}>
          {cards.party.map((card) => (
            <Combatant key={card.id} card={card} acts={!result && card.id === fight.turn} />
          ))}
        </ul>
        <ul className="combat__side combat__side--enemies" aria-label={words.enemies}>
          {cards.enemies.map((card) => {
            const attack = attackOn(card.id);
            return (
              <Combatant key={card.id} card={card}>
                {attack && <ChoiceButton choice={attack} className="combatant__attack" />}
              </Combatant>
            );
          })}
        </ul>
      </div>
      {note.length > 0 && (
        <p className="combat__note" aria-live="polite">
          {note.join('\n')}
        </p>
      )}
      <ol className="combat__choices" aria-label={words.actions}>
        {others.map((choice) => (
          <li key={choice.key}>
            <ChoiceButton choice={choice} className="combat__choice" />
          </li>
        ))}
      </ol>
    </section>
  );
}
