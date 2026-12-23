import { useTexts } from '../i18n/texts';
import { useGameStore } from '../store/gameStore';

/** All the keys of the game (`?`). It opens over anything, also over the title and a fight. */
export function ControlsHelp() {
  const open = useGameStore((state) => state.helpOpen);
  const toggleHelp = useGameStore((state) => state.toggleHelp);
  const { close, controls: words } = useTexts().ui;
  if (!open) return null;
  return (
    <section className="screen controls" role="dialog" aria-labelledby="controls-title">
      <div className="journal__card">
        <header className="journal__header">
          <h2 id="controls-title" className="journal__title">
            {words.title}
          </h2>
          <button type="button" className="screen__choice" onClick={toggleHelp}>
            <kbd>?</kbd> {close}
          </button>
        </header>
        <div className="controls__groups">
          {words.groups.map(({ title, controls }) => (
            <section key={title} aria-label={title}>
              <h3 className="journal__heading">{title}</h3>
              <dl className="controls__list">
                {controls.map(([keys, action]) => (
                  <div key={keys} className="screen__control">
                    <dt>
                      <kbd>{keys}</kbd>
                    </dt>
                    <dd>{action}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}

/** The button in the corner that opens it. */
export function ControlsButton() {
  const toggleHelp = useGameStore((state) => state.toggleHelp);
  const words = useTexts().ui.controls;
  return (
    <button type="button" className="sound-toggle" onClick={toggleHelp}>
      {words.title} <kbd>?</kbd>
    </button>
  );
}
