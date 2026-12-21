import { currentLine, isAwaitingChoice, isLastLine } from '../game/dialogue/dialogue';
import { SPEAKER_NAMES } from '../game/dialogue/scripts';
import { getInteractable } from '../game/interactables';
import { useGameStore } from '../store/gameStore';

/**
 * Dialogue panel at the bottom of the screen: speaker, current line and controls. E, Space
 * or Enter (or the button) shows the next line. On the last line the replies appear; a click
 * or the number key picks one. Escape or × closes the conversation. A fight is not shown
 * here: the combat panel takes over.
 */
export function DialogueBox() {
  const dialogue = useGameStore((state) => state.dialogue);
  const advance = useGameStore((state) => state.advanceDialogue);
  const choose = useGameStore((state) => state.chooseOption);
  const close = useGameStore((state) => state.closeDialogue);
  const rolling = useGameStore((state) => state.pendingRolls.length > 0);

  // The dice panel takes the place of the dialogue until its rolls have been seen.
  if (!dialogue || rolling) return null;
  const line = currentLine(dialogue);
  const last = isLastLine(dialogue);
  const choosing = isAwaitingChoice(dialogue);
  const narrated = line.speaker === 'narrator';
  // The Game Master is answering: the placeholder line pulses and E skips the wait.
  const thinking = dialogue.waiting === true && last;
  const title = narrated ? getInteractable(dialogue.objectId).name : SPEAKER_NAMES[line.speaker];

  return (
    <section className="dialogue" role="dialog" aria-labelledby="dialogue-speaker">
      <header className="dialogue__header">
        <h2 id="dialogue-speaker" className="dialogue__speaker">
          {title}
          {line.ai && (
            <span className="dialogue__ai" title="Written by the Game Master (AI)">
              AI
            </span>
          )}
        </h2>
        <button
          type="button"
          className="dialogue__close"
          onClick={close}
          aria-label="Close the conversation"
          title="Close (Esc)"
        >
          ×
        </button>
      </header>
      {thinking ? (
        <p className="dialogue__text dialogue__text--thinking" aria-busy="true">
          {/* The footer says what is going on; the dots are decoration. */}
          <span className="dialogue__thinking" aria-hidden="true">
            {line.text}
          </span>
        </p>
      ) : (
        <p
          className={narrated ? 'dialogue__text dialogue__text--narration' : 'dialogue__text'}
          aria-live="polite"
        >
          {line.text}
        </p>
      )}
      {choosing ? (
        <ol className="dialogue__choices" aria-label="Replies">
          {dialogue.choices.map((choice, index) => (
            <li key={`${dialogue.lineIndex}-${index}`}>
              <button type="button" className="dialogue__choice" onClick={() => choose(index)}>
                <kbd>{index + 1}</kbd> {choice.label}
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <footer className="dialogue__footer">
          <span className="dialogue__progress">
            {thinking
              ? 'The Game Master is thinking…'
              : `${dialogue.lineIndex + 1} / ${dialogue.lines.length}`}
          </span>
          <button type="button" className="dialogue__next" onClick={advance}>
            {thinking ? 'Skip' : last ? 'End' : 'Continue'} <kbd>E</kbd>
          </button>
        </footer>
      )}
    </section>
  );
}
