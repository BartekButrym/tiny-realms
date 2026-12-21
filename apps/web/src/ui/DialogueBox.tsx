import { currentLine, isLastLine } from '../game/dialogue/dialogue';
import { SPEAKER_NAMES } from '../game/dialogue/scripts';
import { getInteractable } from '../game/interactables';
import { useGameStore } from '../store/gameStore';

/**
 * Dialogue panel at the bottom of the screen: speaker, current line and controls. E, Space
 * or Enter (or the button) shows the next line; Escape or × closes the conversation.
 */
export function DialogueBox() {
  const dialogue = useGameStore((state) => state.dialogue);
  const advance = useGameStore((state) => state.advanceDialogue);
  const close = useGameStore((state) => state.closeDialogue);

  if (!dialogue) return null;
  const line = currentLine(dialogue);
  const last = isLastLine(dialogue);
  const narrated = line.speaker === 'narrator';
  const title = narrated ? getInteractable(dialogue.objectId).name : SPEAKER_NAMES[line.speaker];

  return (
    <section className="dialogue" role="dialog" aria-labelledby="dialogue-speaker">
      <header className="dialogue__header">
        <h2 id="dialogue-speaker" className="dialogue__speaker">
          {title}
        </h2>
        <button
          type="button"
          className="dialogue__close"
          onClick={close}
          aria-label="Zamknij rozmowę"
          title="Zamknij (Esc)"
        >
          ×
        </button>
      </header>
      <p
        className={narrated ? 'dialogue__text dialogue__text--narration' : 'dialogue__text'}
        aria-live="polite"
      >
        {line.text}
      </p>
      <footer className="dialogue__footer">
        <span className="dialogue__progress">
          {dialogue.lineIndex + 1} / {dialogue.lines.length}
        </span>
        <button type="button" className="dialogue__next" onClick={advance}>
          {last ? 'Zakończ' : 'Dalej'} <kbd>E</kbd>
        </button>
      </footer>
    </section>
  );
}
