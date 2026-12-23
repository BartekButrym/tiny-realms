import { nextStep } from '../game/quests/questView';
import { regionName } from '../game/text/labels';
import { mapHeading, mapPoint } from '../game/world/minimap';
import { REGIONS, regionAt } from '../game/world/regions';
import { useTexts } from '../i18n/texts';
import { bridgeShown, useGameStore } from '../store/gameStore';
import { HERO_ARROW, MAP_VIEW_BOX, MapPicture } from './MapPicture';

/** Size of the hero's arrow, which is drawn 11 units long. */
const ARROW_SCALE = 0.42;
/** The target of the tracked quest: a pin that stands on the place. */
const TARGET_PIN = 'M0 0 L-2.2 -4 A2.6 2.6 0 1 1 2.2 -4 Z';

/**
 * The world map (M): the regions the hero has discovered with their names, the paths, the river,
 * the bridge, the target of the tracked quest and the hero. The game waits while it is open, so nothing on it has to move.
 */
export function WorldMap() {
  const open = useGameStore((state) => state.mapOpen);
  if (!open) return null;
  return <OpenMap />;
}

function OpenMap() {
  const { close, map: words } = useTexts().ui;
  const player = useGameStore((state) => state.player);
  const discovered = useGameStore((state) => state.discoveredRegions);
  const bridge = useGameStore(bridgeShown);
  // Also in a region that is not discovered yet: whoever gave the quest said where to go.
  const target = useGameStore((state) =>
    state.trackedQuest === null ? null : nextStep(state.shownRules, state.trackedQuest).target,
  );
  const pin = target && mapPoint(target.position);
  const toggleMap = useGameStore((state) => state.toggleMap);
  const hero = mapPoint(player.position);
  const turn = (mapHeading(player.facing) * 180) / Math.PI;

  return (
    <section className="screen world-map" role="dialog" aria-labelledby="world-map-title">
      <div className="world-map__card">
        <header className="world-map__header">
          <h2 id="world-map-title" className="world-map__title">
            {words.title}
          </h2>
          <span className="world-map__count">
            {words.discovered(discovered.length, REGIONS.length)}
          </span>
          <button type="button" className="screen__choice" onClick={toggleMap}>
            <kbd>M</kbd> {close}
          </button>
        </header>
        <svg className="world-map__view" viewBox={MAP_VIEW_BOX}>
          <MapPicture
            id="world-map-world"
            discovered={discovered}
            bridge={bridge}
            here={regionAt(player.position)}
          />
          {REGIONS.filter(({ id }) => discovered.includes(id)).map(({ id, center, radius }) => {
            // Above the region, where it covers neither its landmarks nor the hero.
            const top = mapPoint({ x: center.x - radius / 2, z: center.z - radius / 2 });
            return (
              <text key={id} className="world-map__name" x={top.x} y={top.y}>
                {regionName(id)}
              </text>
            );
          })}
          {target && pin && (
            <path
              className="world-map__target"
              aria-label={words.target(target.name)}
              role="img"
              d={TARGET_PIN}
              transform={`translate(${pin.x} ${pin.y})`}
            />
          )}
          <path
            className="world-map__hero"
            aria-label={words.hero}
            role="img"
            d={HERO_ARROW}
            transform={`translate(${hero.x} ${hero.y}) rotate(${turn}) scale(${ARROW_SCALE})`}
          />
        </svg>
      </div>
    </section>
  );
}
