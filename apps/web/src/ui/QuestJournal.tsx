import { journal, trackableQuests, type JournalEntry } from '../game/quests/questView';
import { REGION_NAMES } from '../game/text/labels';
import { regionAt } from '../game/world/regions';
import { useGameStore } from '../store/gameStore';

/**
 * The quest journal (J): the quests the hero has heard of, how far they are, where to go next and
 * how they were done. A click or a number key picks the quest that the HUD and the map follow.
 */
export function QuestJournal() {
  const open = useGameStore((state) => state.journalOpen);
  if (!open) return null;
  return <OpenJournal />;
}

function OpenJournal() {
  const rules = useGameStore((state) => state.shownRules);
  const toggleJournal = useGameStore((state) => state.toggleJournal);
  const { active, available, completed } = journal(rules);
  const keys = trackableQuests(rules);

  const section = (title: string, entries: readonly JournalEntry[]) =>
    entries.length > 0 && (
      <section className="journal__section" aria-label={title}>
        <h3 className="journal__heading">{title}</h3>
        <ul className="journal__list">
          {entries.map((entry) => (
            <Quest key={entry.id} entry={entry} number={keys.indexOf(entry.id) + 1} />
          ))}
        </ul>
      </section>
    );

  return (
    <section className="screen journal" role="dialog" aria-labelledby="journal-title">
      <div className="journal__card">
        <header className="journal__header">
          <h2 id="journal-title" className="journal__title">
            Quest journal
          </h2>
          <button type="button" className="screen__choice" onClick={toggleJournal}>
            <kbd>J</kbd> Close
          </button>
        </header>
        {section('Active', active)}
        {section('Available', available)}
        {section('Completed', completed)}
        {active.length + available.length + completed.length === 0 && (
          <p className="journal__empty">You have not heard of any quests yet.</p>
        )}
      </div>
    </section>
  );
}

/** `number` is the key that tracks the quest; 0 for a quest that cannot be tracked. */
function Quest({ entry, number }: { readonly entry: JournalEntry; readonly number: number }) {
  const tracked = useGameStore((state) => state.trackedQuest === entry.id);
  const discovered = useGameStore((state) => state.discoveredRegions);
  const trackQuest = useGameStore((state) => state.trackQuest);
  const { target } = entry;
  const region = target && regionAt(target.position);
  // A place in a region the hero has not found yet is not given away.
  const regionName = region && discovered.includes(region) ? REGION_NAMES[region] : null;

  return (
    <li className="journal__quest" data-status={entry.status}>
      <div className="journal__quest-header">
        <h4 className="journal__quest-title">{entry.title}</h4>
        {number > 0 && (
          <button
            type="button"
            className="journal__track"
            aria-pressed={tracked}
            onClick={() => trackQuest(entry.id)}
          >
            {number <= 9 && <kbd>{number}</kbd>} {tracked ? 'Tracked' : 'Track'}
          </button>
        )}
      </div>
      {entry.status !== 'available' && (
        <ul className="journal__objectives" aria-label="Objectives">
          {entry.objectives.map((objective) => (
            <li key={objective.id} data-done={objective.done}>
              <span aria-hidden="true">{objective.done ? '✓' : '○'}</span> {objective.text}
              {objective.count !== null && ` (${objective.count})`}
              {objective.done && <span className="visually-hidden"> (done)</span>}
            </li>
          ))}
        </ul>
      )}
      {entry.ways.length > 0 && (
        <>
          <p className="journal__detail">Any of these will do:</p>
          <ul className="journal__ways" aria-label="Ways">
            {entry.ways.map((way) => (
              <li key={way.id} data-failed={way.failed}>
                {way.failed && <span className="visually-hidden">Failed: </span>}
                <span className="journal__way">{way.text}</span>
                {way.count !== null && ` (${way.count})`}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="journal__step">
        {entry.status === 'completed' ? entry.step : `Next: ${entry.step}`}
      </p>
      {target && (
        <p className="journal__detail">
          Where: {target.name}
          {regionName !== null && `, ${regionName}`}
        </p>
      )}
      {entry.recommendedLevel !== null && (
        <p className="journal__detail">For a fight: level {entry.recommendedLevel} or higher</p>
      )}
      {entry.approach !== null && <p className="journal__detail">How: {entry.approach}</p>}
    </li>
  );
}
