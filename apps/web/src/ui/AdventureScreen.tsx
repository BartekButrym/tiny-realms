import { ENDING_CHOICES, TITLE_TEXT, endingSummary, titleChoices } from '../game/screens/screens';
import { screenShown, useGameStore } from '../store/gameStore';

/**
 * The full screens over the forest: the title with the story and the controls before the
 * adventure, and the summary when the quest is complete. Keys work as on a dialogue (E or a
 * number picks an option); the store decides what each option does.
 */
export function AdventureScreen() {
  const screen = useGameStore(screenShown);
  const rules = useGameStore((state) => state.shownRules);
  const choose = useGameStore((state) => state.chooseOption);
  const hasSave = useGameStore((state) => state.savedGame !== null);

  if (screen === 'title') {
    return (
      <section className="screen screen--title" role="dialog" aria-labelledby="screen-title">
        <div className="screen__card">
          <h2 id="screen-title" className="screen__title">
            {TITLE_TEXT.title}
          </h2>
          <p className="screen__subtitle">{TITLE_TEXT.subtitle}</p>
          {TITLE_TEXT.story.map((line) => (
            <p key={line} className="screen__text">
              {line}
            </p>
          ))}
          <dl className="screen__controls" aria-label="Sterowanie">
            {TITLE_TEXT.controls.map(([keys, action]) => (
              <div key={keys} className="screen__control">
                <dt>
                  <kbd>{keys}</kbd>
                </dt>
                <dd>{action}</dd>
              </div>
            ))}
          </dl>
          <ol className="screen__choices" aria-label="Start">
            {titleChoices(hasSave).map((choice, index) => (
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
          <ol className="screen__choices" aria-label="Co dalej">
            {ENDING_CHOICES.map((choice, index) => (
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
