import { useEffect, useState } from 'react';
import { regionName } from '../game/text/labels';
import { regionEntered, type RegionId } from '../game/world/regions';
import { useTexts } from '../i18n/texts';
import { useGameStore } from '../store/gameStore';

/** How long the banner stays, with its fades (global.css), in milliseconds. */
export const BANNER_MS = 3600;

type Shown = { readonly id: RegionId; readonly isNew: boolean; readonly key: number };

/** The name of the region, for a moment, whenever the hero walks into one. */
export function RegionBanner() {
  const words = useTexts().ui.map;
  const [shown, setShown] = useState<Shown | null>(null);

  useEffect(() => {
    let current: RegionId | null = null;
    let key = 0;
    const stop = useGameStore.subscribe((state, previous) => {
      if (!state.started) return;
      const region = regionEntered(current, state.player.position);
      if (region === current) return;
      current = region;
      if (region === null) return;
      key += 1;
      // A loaded adventure brings its regions with it: those are not news.
      const isNew = previous.started && !previous.discoveredRegions.includes(region);
      setShown({ id: region, isNew, key });
    });
    return stop;
  }, []);

  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), BANNER_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  if (!shown) return null;
  return (
    <div key={shown.key} className="region-banner" role="status">
      <p className="region-banner__name">{regionName(shown.id)}</p>
      {shown.isNew && <p className="region-banner__note">{words.newRegion}</p>}
    </div>
  );
}
