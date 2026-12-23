import { useLayoutEffect, useRef } from 'react';
import { regionName } from '../game/text/labels';
import { MAP_HALF_HEIGHT, MAP_HALF_WIDTH, mapHeading, mapPoint } from '../game/world/minimap';
import { regionAt } from '../game/world/regions';
import { useTexts } from '../i18n/texts';
import { bridgeShown, useGameStore } from '../store/gameStore';
import { HERO_ARROW, MAP_VIEW_BOX, MapPicture } from './MapPicture';

/** The width inside the side column of the HUD (global.css), in pixels. */
const WIDTH = 234;
const SCALE = WIDTH / (2 * MAP_HALF_WIDTH);
const HEIGHT = 2 * MAP_HALF_HEIGHT * SCALE;

/**
 * The world as far as it is known with the hero on it, and the name of the region the hero is in.
 * The arrow is moved straight from the store: React only renders when the hero enters another
 * region.
 */
export function Minimap() {
  const regionId = useGameStore((state) => regionAt(state.player.position));
  const discovered = useGameStore((state) => state.discoveredRegions);
  const bridge = useGameStore(bridgeShown);
  const words = useTexts().ui.hud;
  const marker = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const place = ({ player }: ReturnType<typeof useGameStore.getState>) => {
      if (!marker.current) return;
      const { x, y } = mapPoint(player.position);
      const left = ((x + MAP_HALF_WIDTH) * SCALE).toFixed(1);
      const top = ((y + MAP_HALF_HEIGHT) * SCALE).toFixed(1);
      const turn = mapHeading(player.facing).toFixed(3);
      marker.current.style.transform = `translate(${left}px, ${top}px) rotate(${turn}rad)`;
    };
    place(useGameStore.getState());
    return useGameStore.subscribe((state, previous) => {
      if (state.player !== previous.player) place(state);
    });
  }, []);

  return (
    <section className="minimap" aria-label={words.minimap}>
      <div className="minimap__view" style={{ width: WIDTH, height: HEIGHT }} aria-hidden="true">
        <svg width={WIDTH} height={HEIGHT} viewBox={MAP_VIEW_BOX}>
          <MapPicture id="minimap-world" discovered={discovered} bridge={bridge} here={regionId} />
        </svg>
        <div ref={marker} className="minimap__hero">
          <svg width="14" height="14" viewBox="-7 -7 14 14">
            <path d={HERO_ARROW} />
          </svg>
        </div>
      </div>
      <p className="minimap__name">{regionName(regionId)}</p>
    </section>
  );
}
