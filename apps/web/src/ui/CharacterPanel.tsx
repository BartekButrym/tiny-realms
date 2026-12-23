import { useEffect, useRef } from 'react';
import { playerCombatant } from '@tiny-realms/engine';
import { abilityViews, type AbilityView } from '../game/character/characterView';
import { useTexts } from '../i18n/texts';
import { useGameStore } from '../store/gameStore';
import { ExperienceBar } from './ExperienceBar';

/**
 * The character panel (C): the level, the abilities with what they are good for, and the values
 * that follow from them. A click or a number key spends an ability point; what it would change is
 * always written out first, as there is no taking it back.
 */
export function CharacterPanel() {
  const open = useGameStore((state) => state.characterOpen);
  if (!open) return null;
  return <OpenPanel />;
}

function OpenPanel() {
  const rules = useGameStore((state) => state.shownRules);
  const toggleCharacter = useGameStore((state) => state.toggleCharacter);
  const { labels, ui } = useTexts();
  const words = ui.character;
  const panel = useRef<HTMLElement>(null);
  const { level, xp, hp, unspentPoints } = rules.player;

  // From here Tab leads straight to the buttons of the panel.
  useEffect(() => panel.current?.focus(), []);

  return (
    <section
      ref={panel}
      className="screen character"
      role="dialog"
      aria-labelledby="character-title"
      tabIndex={-1}
    >
      <div className="journal__card">
        <header className="journal__header">
          <h2 id="character-title" className="journal__title">
            {words.title}
          </h2>
          <button type="button" className="screen__choice" onClick={toggleCharacter}>
            <kbd>C</kbd> {ui.close}
          </button>
        </header>
        <div className="character__level">
          <span>
            {ui.level} {level}
          </span>
          <ExperienceBar xp={xp} />
        </div>
        <dl className="character__derived">
          <div>
            <dt>{labels.health}</dt>
            <dd>
              {hp.current}/{hp.max}
            </dd>
          </div>
          <div>
            <dt>{words.armorClass}</dt>
            <dd>{playerCombatant(rules).armorClass}</dd>
          </div>
        </dl>
        <p className="character__points" role="status" data-waiting={unspentPoints > 0}>
          {unspentPoints > 0 ? words.points(unspentPoints) : words.noPoints}
        </p>
        <ul className="journal__list" aria-label={words.abilities}>
          {abilityViews(rules).map((ability, index) => (
            <AbilityRow key={ability.id} ability={ability} number={index + 1} />
          ))}
        </ul>
      </div>
    </section>
  );
}

function AbilityRow({
  ability,
  number,
}: {
  readonly ability: AbilityView;
  readonly number: number;
}) {
  const spendAbilityPoint = useGameStore((state) => state.spendAbilityPoint);
  const words = useTexts().ui.character;
  const { id, name, value, affects, preview, atCap } = ability;
  const previewId = `character-preview-${id}`;

  return (
    <li className="journal__quest">
      <div className="journal__quest-header">
        <h3 className="journal__quest-title">
          {name} <span className="character__value">{value}</span>
        </h3>
        {/* Not `disabled`: the focus would be lost with the last point. The store refuses. */}
        <button
          type="button"
          className="journal__track character__plus"
          aria-label={words.raise(name)}
          aria-describedby={preview ? previewId : undefined}
          aria-disabled={preview === null}
          onClick={() => spendAbilityPoint(id)}
        >
          <kbd>{number}</kbd> +
        </button>
      </div>
      <p className="journal__detail">{affects}</p>
      {preview && (
        <p id={previewId} className="character__preview">
          {preview.join(' · ')}
        </p>
      )}
      {atCap && <p className="journal__detail">{words.atCap}</p>}
    </li>
  );
}
