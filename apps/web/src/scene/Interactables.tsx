import { useGLTF } from '@react-three/drei';
import { getInteractable } from '../game/interactables';
import { useGameStore } from '../store/gameStore';
import { GOBLIN_MODEL, RANGER_MODEL } from './assets/characterModels';
import { CHEST_MODEL } from './assets/propModels';
import { Chest } from './components/Chest';
import { InteractionMarker } from './components/InteractionMarker';
import { Npc } from './components/Npc';

for (const url of [RANGER_MODEL.url, GOBLIN_MODEL.url, CHEST_MODEL.url]) {
  useGLTF.preload(url);
}

/**
 * Visuals of the interactive objects; their positions and colliders come from game data.
 * A defeated goblin is gone from the world (the engine sets `alive: false`).
 */
export function Interactables() {
  const goblinAlive = useGameStore((state) => state.rules.goblin.alive);

  return (
    <>
      <Npc model={RANGER_MODEL} object={getInteractable('ranger')} />
      {goblinAlive && <Npc model={GOBLIN_MODEL} object={getInteractable('goblin')} />}
      <Chest model={CHEST_MODEL} object={getInteractable('camp_chest')} />
      <InteractionMarker />
    </>
  );
}
