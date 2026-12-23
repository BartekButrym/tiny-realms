import { useEffect, useState } from 'react';
import { useTexts } from '../i18n/texts';
import { isBusy, useGameStore } from '../store/gameStore';

/** How long a line of the companion stays on screen, in milliseconds. */
export const COMPANION_LINE_MS = 6000;

/** What Mira says on the way. It needs no answer, and gives way to everything that does. */
export function CompanionLine() {
  const line = useGameStore((state) => state.companionLine);
  const busy = useGameStore(isBusy);
  const [doneId, setDoneId] = useState<number | null>(null);
  const { labels } = useTexts();
  const id = line?.id;

  useEffect(() => {
    if (id === undefined) return;
    const timer = setTimeout(() => setDoneId(id), COMPANION_LINE_MS);
    return () => clearTimeout(timer);
  }, [id]);

  if (!line || line.id === doneId || busy) return null;
  return (
    <p key={line.id} className="companion-line" role="status">
      <span className="companion-line__name">{labels.mira}</span> {line.text}{' '}
      {line.byGameMaster && <span className="game-master-label">{labels.gameMaster}</span>}
    </p>
  );
}
