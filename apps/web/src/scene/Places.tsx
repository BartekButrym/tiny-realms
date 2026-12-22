import { useGLTF } from '@react-three/drei';
import { Suspense, useEffect, type ReactNode } from 'react';
import { getInteractable } from '../game/interactables';
import { BIRCHFORD_PLACEMENTS } from '../game/world/birchford';
import { bridgePlacements } from '../game/world/bridge';
import { MIRROR_LAKE_PLACEMENTS } from '../game/world/mirrorLake';
import type { PlacePlacement } from '../game/world/placeModels';
import type { PlaceId } from '../game/world/places';
import { useGameStore } from '../store/gameStore';
import {
  BLACKSMITH_MODEL,
  ELDER_MODEL,
  FISHERMAN_MODEL,
  INNKEEPER_MODEL,
  type CharacterModel,
} from './assets/characterModels';
import { PLACE_MODELS } from './assets/placeModels';
import { Npc } from './components/Npc';
import { Pier } from './components/Pier';
import { PlaceProps } from './components/PlaceProps';
import { Reeds } from './components/Reeds';
import { ShowWhenReady } from './components/ShowWhenReady';
import { usePlaceNear } from './components/usePlaceNear';

const BRIDGE_PLACEMENTS = {
  broken: bridgePlacements('broken'),
  open: bridgePlacements('open'),
} as const;

/**
 * Draws a place once the hero has come near it. Its models load behind its own `Suspense`, so
 * the rest of the world stays on screen meanwhile.
 */
function Place({
  id,
  placements,
  characters = [],
  children,
}: {
  readonly id: PlaceId;
  readonly placements: readonly PlacePlacement[];
  readonly characters?: readonly CharacterModel[];
  readonly children?: ReactNode;
}) {
  const near = usePlaceNear(id);

  useEffect(() => {
    if (!near) return;
    // All files at once, instead of one after another as the components ask for them.
    const urls = [...placements.map(({ model }) => PLACE_MODELS[model]), ...characters];
    for (const url of new Set(urls.map((model) => model.url))) useGLTF.preload(url);
  }, [near, placements, characters]);

  if (!near) return null;
  return (
    <Suspense fallback={null}>
      <ShowWhenReady>
        <PlaceProps placements={placements} />
        {children}
      </ShowWhenReady>
    </Suspense>
  );
}

const VILLAGE_CHARACTERS = [ELDER_MODEL, INNKEEPER_MODEL, BLACKSMITH_MODEL];
const LAKE_CHARACTERS = [FISHERMAN_MODEL];

/** Birchford, Mirror Lake and the bridge; where things stand comes from game/world. */
export function Places() {
  const bridge = useGameStore((state) => state.bridge);
  return (
    <>
      <Place id="birchford" placements={BIRCHFORD_PLACEMENTS} characters={VILLAGE_CHARACTERS}>
        <Npc model={ELDER_MODEL} object={getInteractable('elder')} />
        <Npc model={INNKEEPER_MODEL} object={getInteractable('innkeeper')} />
        <Npc model={BLACKSMITH_MODEL} object={getInteractable('blacksmith')} />
      </Place>
      <Place id="mirror_lake" placements={MIRROR_LAKE_PLACEMENTS} characters={LAKE_CHARACTERS}>
        <Pier />
        <Reeds />
        <Npc model={FISHERMAN_MODEL} object={getInteractable('fisherman')} />
      </Place>
      <Place id="bridge" placements={BRIDGE_PLACEMENTS[bridge]} />
    </>
  );
}
