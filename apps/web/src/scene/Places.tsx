import { useGLTF } from '@react-three/drei';
import { Suspense, useEffect, type ReactNode } from 'react';
import { isCompanionFollowing, questStatus } from '@tiny-realms/engine';
import { getInteractable } from '../game/interactables';
import { BIRCHFORD_PLACEMENTS } from '../game/world/birchford';
import { bridgePlacements } from '../game/world/bridge';
import { FEN_REEDS, GLOOMFEN_PLACEMENTS, GRAVEYARD_LIGHT } from '../game/world/gloomfen';
import { ARENA_LIGHT, GREYRIDGE_PLACEMENTS } from '../game/world/greyridge';
import { MIRROR_LAKE_PLACEMENTS, REEDS } from '../game/world/mirrorLake';
import type { PlacePlacement } from '../game/world/placeModels';
import type { PlaceId } from '../game/world/places';
import { bridgeShown, useGameStore } from '../store/gameStore';
import {
  BLACKSMITH_MODEL,
  ELDER_MODEL,
  FISHERMAN_MODEL,
  INNKEEPER_MODEL,
  MIRA_MODEL,
  type CharacterModel,
} from './assets/characterModels';
import { enemyModelsOf } from './assets/enemyModels';
import { PLACE_MODELS } from './assets/placeModels';
import { BridgeBed } from './components/BridgeBed';
import { FallenTrunk } from './components/FallenTrunk';
import { FlickeringLight } from './components/FlickeringLight';
import { Gravestones } from './components/Gravestones';
import { MineRails } from './components/MineRails';
import { MineShaft } from './components/MineShaft';
import { Npc } from './components/Npc';
import { Pier } from './components/Pier';
import { PlaceProps } from './components/PlaceProps';
import { RoamingEnemies } from './components/RoamingEnemies';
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

const VILLAGE_CHARACTERS = [ELDER_MODEL, INNKEEPER_MODEL, BLACKSMITH_MODEL, MIRA_MODEL];
const LAKE_CHARACTERS = [FISHERMAN_MODEL, ...enemyModelsOf('mirror_lake')];
const FEN_CHARACTERS = [MIRA_MODEL, ...enemyModelsOf('gloomfen')];
const RIDGE_CHARACTERS = enemyModelsOf('greyridge');

/**
 * Mira on her island until the innkeeper knows of her, then at the inn, unless she is with the hero
 * (`Companion`): never both in view.
 */
function Mira({ at }: { readonly at: 'mira_trapped' | 'mira' }) {
  const isBack = useGameStore(
    (state) => questStatus(state.shownRules, 'lost_healer') === 'completed',
  );
  // Sent away, she is still on her way out of sight for a while.
  const isAway = useGameStore(
    (state) => isCompanionFollowing(state.shownRules) || state.companion !== null,
  );
  if (isAway || isBack !== (at === 'mira')) return null;
  return <Npc model={MIRA_MODEL} object={getInteractable(at)} />;
}

/** Every place of the expansion; where things stand comes from game/world. */
export function Places() {
  const bridge = useGameStore(bridgeShown);
  return (
    <>
      <Place id="birchford" placements={BIRCHFORD_PLACEMENTS} characters={VILLAGE_CHARACTERS}>
        <Npc model={ELDER_MODEL} object={getInteractable('elder')} />
        <Npc model={INNKEEPER_MODEL} object={getInteractable('innkeeper')} />
        <Npc model={BLACKSMITH_MODEL} object={getInteractable('blacksmith')} />
        <Mira at="mira" />
      </Place>
      <Place id="mirror_lake" placements={MIRROR_LAKE_PLACEMENTS} characters={LAKE_CHARACTERS}>
        <Pier />
        <Reeds reeds={REEDS} />
        <Npc model={FISHERMAN_MODEL} object={getInteractable('fisherman')} />
        <RoamingEnemies place="mirror_lake" />
      </Place>
      <Place id="gloomfen" placements={GLOOMFEN_PLACEMENTS} characters={FEN_CHARACTERS}>
        <Gravestones />
        <FallenTrunk />
        <Mira at="mira_trapped" />
        <Reeds reeds={FEN_REEDS} tint="#c9a878" />
        <RoamingEnemies place="gloomfen" />
      </Place>
      {/* The lights are outside their places: one that is added later makes every shader compile again. */}
      <FlickeringLight
        at={GRAVEYARD_LIGHT}
        height={1}
        color="#ffb35c"
        intensity={13}
        distance={8}
      />
      <Place id="greyridge" placements={GREYRIDGE_PLACEMENTS} characters={RIDGE_CHARACTERS}>
        <MineRails />
        <MineShaft />
        <RoamingEnemies place="greyridge" />
      </Place>
      <FlickeringLight at={ARENA_LIGHT} height={2.4} color="#ff9d4d" intensity={34} distance={13} />
      <Place id="bridge" placements={BRIDGE_PLACEMENTS[bridge]}>
        {bridge === 'open' && <BridgeBed />}
      </Place>
    </>
  );
}
