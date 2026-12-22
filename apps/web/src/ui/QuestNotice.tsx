import { useEffect, useState } from 'react';
import { FINAL_QUEST, type GameEvent, type QuestId } from '@tiny-realms/engine';
import { questTexts } from '../game/quests/questTexts';
import { useGameStore } from '../store/gameStore';
import { BANNER_MS } from './RegionBanner';

/** The quest that these events completed, unless it is the final one: that has the ending screen. */
function completedQuest(events: readonly GameEvent[], finalQuest: QuestId): QuestId | null {
  for (const event of events) {
    if (event.type !== 'quest_status_changed' || event.to !== 'completed') continue;
    if (event.questId !== finalQuest) return event.questId;
  }
  return null;
}

type Shown = { readonly id: QuestId; readonly key: number };

/** "Quest completed", for a moment. Tests choose another final quest. */
export function QuestNotice({ finalQuest = FINAL_QUEST }: { readonly finalQuest?: QuestId }) {
  const [shown, setShown] = useState<Shown | null>(null);

  useEffect(
    () =>
      useGameStore.subscribe(({ shownEvents }, previous) => {
        if (!shownEvents || shownEvents.id === previous.shownEvents?.id) return;
        const id = completedQuest(shownEvents.events, finalQuest);
        if (id !== null) setShown({ id, key: shownEvents.id });
      }),
    [finalQuest],
  );

  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), BANNER_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  if (!shown) return null;
  return (
    <div key={shown.key} className="region-banner quest-notice" role="status">
      <p className="region-banner__note">Quest completed</p>
      <p className="region-banner__name">{questTexts(shown.id).title}</p>
    </div>
  );
}
