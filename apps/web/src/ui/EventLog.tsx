import { useTexts } from '../i18n/texts';
import { useGameStore } from '../store/gameStore';

/** The latest engine events as text (rolls with their full sums, loot, quest changes). */
export function EventLog() {
  const entries = useGameStore((state) => state.eventLog);
  const words = useTexts().ui.hud;
  if (entries.length === 0) return null;

  return (
    <section className="event-log" aria-label={words.eventLog}>
      <ol aria-live="polite">
        {entries.map((entry) => (
          <li key={entry.id}>{entry.text}</li>
        ))}
      </ol>
    </section>
  );
}
