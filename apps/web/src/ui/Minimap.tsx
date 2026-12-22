import { memo, useLayoutEffect, useRef } from 'react';
import type { Vec2 } from '@tiny-realms/engine';
import { REGION_NAMES, WILDS_NAME } from '../game/text/labels';
import { SQUARE } from '../game/world/birchford';
import {
  MAP_BUILDINGS,
  MAP_HALF_HEIGHT,
  MAP_HALF_WIDTH,
  MAP_MATRIX,
  mapHeading,
  mapPoint,
} from '../game/world/minimap';
import { PATHS } from '../game/world/paths';
import { REGIONS, WORLD_HALF_SIZE, getRegion, regionAt } from '../game/world/regions';
import { LAKE, RIVER_EAST, RIVER_HALF_WIDTH, RIVER_WEST } from '../game/world/water';
import { RUINS_SITE } from '../scene/forest/layout';
import { useGameStore } from '../store/gameStore';

/** The width inside the side column of the HUD (global.css), in pixels. */
const WIDTH = 234;
const SCALE = WIDTH / (2 * MAP_HALF_WIDTH);
const HEIGHT = 2 * MAP_HALF_HEIGHT * SCALE;
const VIEW_BOX = [-MAP_HALF_WIDTH, -MAP_HALF_HEIGHT, 2 * MAP_HALF_WIDTH, 2 * MAP_HALF_HEIGHT];
const TO_MAP = `matrix(${MAP_MATRIX.join(' ')})`;

const points = (line: readonly Vec2[]) =>
  line.map(({ x, z }) => `${x.toFixed(1)},${z.toFixed(1)}`).join(' ');

const WORLD_CORNER = -WORLD_HALF_SIZE;
const WORLD_SIZE = 2 * WORLD_HALF_SIZE;

/** The world itself, from the data that also draws the ground. It never changes. */
const MapPicture = memo(function MapPicture() {
  return (
    <g>
      <rect
        className="minimap__wilds"
        x={WORLD_CORNER}
        y={WORLD_CORNER}
        width={WORLD_SIZE}
        height={WORLD_SIZE}
      />
      {REGIONS.map(({ id, center, radius }) => (
        <circle
          key={id}
          className={`minimap__region minimap__region--${id}`}
          cx={center.x}
          cy={center.z}
          r={radius}
        />
      ))}
      <circle
        className="minimap__ruins"
        cx={RUINS_SITE.center.x}
        cy={RUINS_SITE.center.z}
        r={RUINS_SITE.radius}
      />
      {Object.entries(PATHS).map(([id, path]) => (
        <polyline key={id} className="minimap__path" points={points(path)} />
      ))}
      {/* Over the paths: the one to the mine is cut where the bridge is broken. */}
      {[RIVER_WEST, RIVER_EAST].map((river) => (
        <polyline
          key={points(river.slice(0, 1))}
          className="minimap__river"
          strokeWidth={2 * RIVER_HALF_WIDTH}
          points={points(river)}
        />
      ))}
      <circle className="minimap__lake" cx={LAKE.center.x} cy={LAKE.center.z} r={LAKE.radius} />
      <circle
        className="minimap__square"
        cx={SQUARE.center.x}
        cy={SQUARE.center.z}
        r={SQUARE.radius}
      />
      {MAP_BUILDINGS.map((corners) => (
        <polygon key={points(corners)} className="minimap__building" points={points(corners)} />
      ))}
    </g>
  );
});

/**
 * The whole world with the hero on it, and the name of the region the hero is in. The arrow is
 * moved straight from the store: React only renders when the hero enters another region.
 */
export function Minimap() {
  const regionId = useGameStore((state) => regionAt(state.player.position));
  const region = regionId && getRegion(regionId);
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
    <section className="minimap" aria-label="Minimap">
      <div className="minimap__view" style={{ width: WIDTH, height: HEIGHT }} aria-hidden="true">
        <svg width={WIDTH} height={HEIGHT} viewBox={VIEW_BOX.join(' ')}>
          <defs>
            <clipPath id="minimap-world">
              <rect x={WORLD_CORNER} y={WORLD_CORNER} width={WORLD_SIZE} height={WORLD_SIZE} />
            </clipPath>
          </defs>
          <g transform={TO_MAP}>
            <g clipPath="url(#minimap-world)">
              <MapPicture />
              {region && (
                <circle
                  className="minimap__here"
                  cx={region.center.x}
                  cy={region.center.z}
                  r={region.radius}
                />
              )}
            </g>
          </g>
        </svg>
        <div ref={marker} className="minimap__hero">
          <svg width="14" height="14" viewBox="-7 -7 14 14">
            <path d="M0 -6 L4.5 5 L0 2.5 L-4.5 5 Z" />
          </svg>
        </div>
      </div>
      <p className="minimap__name">{regionId ? REGION_NAMES[regionId] : WILDS_NAME}</p>
    </section>
  );
}
