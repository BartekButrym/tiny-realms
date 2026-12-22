import { memo } from 'react';
import type { Vec2 } from '@tiny-realms/engine';
import { SQUARE } from '../game/world/birchford';
import type { DiscoveredRegions } from '../game/world/discovery';
import { FEN_POOLS, GRAVES } from '../game/world/gloomfen';
import { ARENA, MINE_LINE } from '../game/world/greyridge';
import {
  MAP_BUILDINGS,
  MAP_HALF_HEIGHT,
  MAP_HALF_WIDTH,
  MAP_MATRIX,
  mapBridge,
} from '../game/world/minimap';
import { PATHS } from '../game/world/paths';
import { REGIONS, WORLD_HALF_SIZE, type RegionId } from '../game/world/regions';
import {
  LAKE,
  RIVER_EAST,
  RIVER_HALF_WIDTH,
  RIVER_WEST,
  type BridgeState,
} from '../game/world/water';
import { RUINS_SITE } from '../scene/forest/layout';

/** The `viewBox` of an SVG that shows the whole world. */
export const MAP_VIEW_BOX = [
  -MAP_HALF_WIDTH,
  -MAP_HALF_HEIGHT,
  2 * MAP_HALF_WIDTH,
  2 * MAP_HALF_HEIGHT,
].join(' ');

const TO_MAP = `matrix(${MAP_MATRIX.join(' ')})`;
const WORLD_CORNER = -WORLD_HALF_SIZE;
const WORLD_SIZE = 2 * WORLD_HALF_SIZE;

const points = (line: readonly Vec2[]) =>
  line.map(({ x, z }) => `${x.toFixed(1)},${z.toFixed(1)}`).join(' ');

/** What can be seen in a region once it is known, over its ground. */
function Landmarks({ id }: { readonly id: RegionId }) {
  switch (id) {
    case 'forgotten_forest':
      return (
        <circle
          className="map__ruins"
          cx={RUINS_SITE.center.x}
          cy={RUINS_SITE.center.z}
          r={RUINS_SITE.radius}
        />
      );
    case 'mirror_lake':
      return <circle className="map__lake" cx={LAKE.center.x} cy={LAKE.center.z} r={LAKE.radius} />;
    case 'birchford':
      return (
        <>
          <circle
            className="map__square"
            cx={SQUARE.center.x}
            cy={SQUARE.center.z}
            r={SQUARE.radius}
          />
          {MAP_BUILDINGS.map((corners) => (
            <polygon key={points(corners)} className="map__building" points={points(corners)} />
          ))}
        </>
      );
    case 'gloomfen':
      return (
        <>
          {FEN_POOLS.map((pool, i) => (
            <polyline
              key={i}
              className="map__pool"
              strokeWidth={2 * pool.radius}
              points={points([pool.a, pool.b])}
            />
          ))}
          {GRAVES.map((grave) => (
            <path
              key={`${grave.x},${grave.z}`}
              className="map__grave"
              d={`M${grave.x - 0.6} ${grave.z}h1.2M${grave.x} ${grave.z - 0.6}v1.6`}
            />
          ))}
        </>
      );
    case 'greyridge':
      return (
        <>
          <polyline className="map__mine" strokeWidth={3.5} points={points(MINE_LINE)} />
          <circle className="map__arena" cx={ARENA.center.x} cy={ARENA.center.z} r={ARENA.radius} />
        </>
      );
  }
}

type Props = {
  /** Distinguishes the clip paths of the maps on the page. */
  readonly id: string;
  readonly discovered: DiscoveredRegions;
  readonly bridge: BridgeState;
  /** The region to outline: the one the hero is in. */
  readonly here: RegionId | null;
};

/**
 * The world seen as the camera sees it, from the same data that draws the ground. The paths, the
 * river and the bridge are always there; a region that has not been discovered is covered with
 * plain woods, so the paths into it end at its edge.
 */
export const MapPicture = memo(function MapPicture({ id, discovered, bridge, here }: Props) {
  const known = REGIONS.filter((region) => discovered.includes(region.id));
  const unknown = REGIONS.filter((region) => !discovered.includes(region.id));
  const current = known.find((region) => region.id === here);
  const circle = ({ center, radius }: (typeof REGIONS)[number]) => ({
    cx: center.x,
    cy: center.z,
    r: radius,
  });
  return (
    <g transform={TO_MAP}>
      <clipPath id={id}>
        <rect x={WORLD_CORNER} y={WORLD_CORNER} width={WORLD_SIZE} height={WORLD_SIZE} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect
          className="map__wilds"
          x={WORLD_CORNER}
          y={WORLD_CORNER}
          width={WORLD_SIZE}
          height={WORLD_SIZE}
        />
        {known.map((region) => (
          <circle
            key={region.id}
            className={`map__region map__region--${region.id}`}
            {...circle(region)}
          />
        ))}
        {Object.entries(PATHS).map(([path, line]) => (
          <polyline key={path} className="map__path" points={points(line)} />
        ))}
        {[RIVER_WEST, RIVER_EAST].map((river) => (
          <polyline
            key={points(river.slice(0, 1))}
            className="map__river"
            strokeWidth={2 * RIVER_HALF_WIDTH}
            points={points(river)}
          />
        ))}
        <g className={`map__bridge map__bridge--${bridge}`}>
          {mapBridge(bridge).map((plank) => (
            <polyline key={points(plank)} points={points(plank)} />
          ))}
        </g>
        {known.map((region) => (
          <Landmarks key={region.id} id={region.id} />
        ))}
        {unknown.map((region) => (
          <circle key={region.id} className="map__wilds" {...circle(region)} />
        ))}
        {current && <circle className="map__here" {...circle(current)} />}
      </g>
    </g>
  );
});

/** The hero on a map: an arrow that points up, to be turned by `mapHeading`. */
export const HERO_ARROW = 'M0 -6 L4.5 5 L0 2.5 L-4.5 5 Z';
