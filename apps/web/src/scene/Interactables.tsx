import { useGLTF } from '@react-three/drei';
import { getInteractable } from '../game/interactables';
import { GOBLIN_MODEL, RANGER_MODEL } from './assets/characterModels';
import { CHEST_MODEL } from './assets/propModels';
import { Chest } from './components/Chest';
import { InteractionMarker } from './components/InteractionMarker';
import { Npc } from './components/Npc';
import { Pickups } from './components/Pickups';

for (const url of [RANGER_MODEL.url, GOBLIN_MODEL.url, CHEST_MODEL.url]) {
  useGLTF.preload(url);
}

/**
 * Visuals of the interactive objects; their positions and colliders come from game data.
 * A defeated goblin stays lying where it fell, but it no longer blocks the way nor can be
 * talked to (`activeInteractables`, `collisionMapFor`).
 */
export function Interactables() {
  return (
    <>
      <Npc model={RANGER_MODEL} object={getInteractable('ranger')} />
      <Npc model={GOBLIN_MODEL} object={getInteractable('goblin')} enemyId="goblin" />
      <Chest model={CHEST_MODEL} object={getInteractable('camp_chest')} />
      <Pickups />
      <InteractionMarker />
    </>
  );
}
