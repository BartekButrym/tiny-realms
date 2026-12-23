import { endingChoices, endingSummary, titleChoices } from '../game/screens/screens';
import { useTexts } from '../i18n/texts';
import { screenShown, useGameStore } from '../store/gameStore';
import { LanguageSwitch } from './LanguageSwitch';

/**
 * The full screens over the forest: the title with the story and the controls before the
 * adventure, and the summary when the quest is complete. Keys work as on a dialogue (E or a
 * number picks an option); the store decides what each option does.
 */
export function AdventureScreen() {
  const screen = useGameStore(screenShown);
  const rules = useGameStore((state) => state.shownRules);
  const choose = useGameStore((state) => state.chooseOption);
  const { controls, title, ending } = useTexts().ui;
  const hasSave = useGameStore((state) => state.savedGame !== null);

  if (screen === 'title') {
    return (
      <section className="screen screen--title" role="dialog" aria-labelledby="screen-title">
        <div className="screen__card">
          <h2 id="screen-title" className="screen__title">
            {title.title}
          </h2>
          <p className="screen__subtitle">{title.subtitle}</p>
          {title.story.map((line) => (
            <p key={line} className="screen__text">
              {line}
            </p>
          ))}
          <dl className="screen__controls" aria-label={controls.title}>
            {controls.first.map(([keys, action]) => (
              <div key={keys} className="screen__control">
                <dt>
                  <kbd>{keys}</kbd>
                </dt>
                <dd>{action}</dd>
              </div>
            ))}
          </dl>
          <ol className="screen__choices" aria-label={title.choices}>
            {titleChoices(hasSave).map((choice, index) => (
              <li key={choice.label}>
                <button type="button" className="screen__choice" onClick={() => choose(index)}>
                  <kbd>{choice.key}</kbd> {choice.label}
                </button>
              </li>
            ))}
          </ol>
          <LanguageSwitch />
        </div>
      </section>
    );
  }

  if (screen === 'ending') {
    const summary = endingSummary(rules);
    return (
      <section className="screen screen--ending" role="dialog" aria-labelledby="screen-title">
        <div className="screen__card">
          <h2 id="screen-title" className="screen__title screen__title--ending">
            {summary.title}
          </h2>
          {summary.lines.map((line) => (
            <p key={line} className="screen__text">
              {line}
            </p>
          ))}
          <ol className="screen__choices" aria-label={ending.choices}>
            {endingChoices().map((choice, index) => (
              <li key={choice.label}>
                <button type="button" className="screen__choice" onClick={() => choose(index)}>
                  <kbd>{choice.key}</kbd> {choice.label}
                </button>
              </li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  return null;
}
