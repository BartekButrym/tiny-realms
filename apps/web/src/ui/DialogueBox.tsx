import { isConversationLocked } from '../game/dialogue/conversations';
import { currentLine, isAwaitingChoice, isLastLine } from '../game/dialogue/dialogue';
import { SPEAKER_NAMES } from '../game/dialogue/scripts';
import { getInteractable } from '../game/interactables';
import { useGameStore } from '../store/gameStore';

/**
 * Dialogue panel at the bottom of the screen: speaker, current line and controls. E, Space
 * or Enter (or the button) shows the next line. On the last line the replies appear; a click
 * or the number key picks one. Escape or × closes the conversation, except during a fight
 * or after a defeat.
 */
export function DialogueBox() {
  const dialogue = useGameStore((state) => state.dialogue);
  const locked = useGameStore((state) => isConversationLocked(state.rules));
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
  const title = narrated ? getInteractable(dialogue.objectId).name : SPEAKER_NAMES[line.speaker];

  return (
    <section className="dialogue" role="dialog" aria-labelledby="dialogue-speaker">
      <header className="dialogue__header">
        <h2 id="dialogue-speaker" className="dialogue__speaker">
          {title}
        </h2>
        {!locked && (
          <button
            type="button"
            className="dialogue__close"
            onClick={close}
            aria-label="Zamknij rozmowę"
            title="Zamknij (Esc)"
          >
            ×
          </button>
        )}
      </header>
      <p
        className={narrated ? 'dialogue__text dialogue__text--narration' : 'dialogue__text'}
        aria-live="polite"
      >
        {line.text}
      </p>
      {choosing ? (
        <ol className="dialogue__choices" aria-label="Odpowiedzi">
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
            {dialogue.lineIndex + 1} / {dialogue.lines.length}
          </span>
          <button type="button" className="dialogue__next" onClick={advance}>
            {last ? 'Zakończ' : 'Dalej'} <kbd>E</kbd>
          </button>
        </footer>
      )}
    </section>
  );
}
