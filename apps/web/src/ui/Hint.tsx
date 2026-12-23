import { useEffect, useState } from 'react';
import {
  HINTS,
  dueHint,
  hintText,
  loadSeenHints,
  saveSeenHints,
  type HintId,
} from '../game/hints/hints';
import { useTexts } from '../i18n/texts';
import { isPanelOpen, screenShown, useGameStore } from '../store/gameStore';

/** How long a hint stays, in milliseconds. */
export const HINT_MS = 9000;

/** A hint in the corner, once each, at the moment it is first of use. It never stops the game. */
export function Hint() {
  useTexts();
  const [seen, setSeen] = useState(() => loadSeenHints(globalThis.localStorage));
  const [current, setCurrent] = useState<HintId | null>(null);
  const due = useGameStore((state) =>
    dueHint({ rules: state.shownRules, regions: state.discoveredRegions.length }, seen),
  );
  const covered = useGameStore((state) => isPanelOpen(state) || screenShown(state) !== null);

  if (current === null && due !== null && !covered) {
    setCurrent(due);
    setSeen([...seen, due]);
  }

  // Under a panel nobody can read it, so its time starts again afterwards.
  useEffect(() => {
    if (current === null || covered) return;
    const timer = setTimeout(() => setCurrent(null), HINT_MS);
    return () => clearTimeout(timer);
  }, [current, covered]);

  useEffect(() => {
    if (seen.length > 0) saveSeenHints(seen);
  }, [seen]);

  if (current === null || covered) return null;
  const { keys } = HINTS[current];
  return (
    <p key={current} className="hint" role="status">
      <span className="hint__keys">
        {keys.map((key) => (
          <kbd key={key}>{key}</kbd>
        ))}
      </span>
      {hintText(current)}
    </p>
  );
}
