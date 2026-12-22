import { useGLTF } from '@react-three/drei';
import { WORLD_VEGETATION as layout } from '../game/world/worldMap';
import { WORLD_INTERACTABLES, footprintOf } from '../game/interactables';
import { InstancedModel } from './components/InstancedModel';
import { Ground } from './components/Ground';
import { NATURE_MODELS, NATURE_MODEL_URLS } from './assets/natureModels';
import type { Placement } from './forest/layout';
import { isUnderProp } from './forest/props';
import { Props } from './components/Props';
import { Water } from './components/Water';
import { useVisibleChunks } from './components/visibleChunks';

const DEAD_TREES_PER_FILE = NATURE_MODELS.deadTreesA.nodes.length;

for (const url of NATURE_MODEL_URLS) {
  useGLTF.preload(url);
}

/** Grass and flowers would poke through the NPCs' feet, the chest and the items: leave a bare patch. */
const BARE_PATCH_MARGIN = 0.15;

function isUnderInteractable(p: Placement): boolean {
  return WORLD_INTERACTABLES.some(
    (object) =>
      Math.hypot(p.x - object.position.x, p.z - object.position.z) <
      footprintOf(object) + BARE_PATCH_MARGIN,
  );
}

// The layout is shared with the collision map (game/world/worldMap.ts): what is drawn is what blocks.
// Dead tree variants are split across two files: 0-4 in file A, 5-9 in file B.
const deadTreesA = layout.deadTrees.filter((p) => p.variant < DEAD_TREES_PER_FILE);
const deadTreesB = layout.deadTrees
  .filter((p) => p.variant >= DEAD_TREES_PER_FILE)
  .map((p) => ({ ...p, variant: p.variant - DEAD_TREES_PER_FILE }));
const isCovered = (p: Placement) => isUnderInteractable(p) || isUnderProp(p);
const grass = layout.grass.filter((p) => !isCovered(p));
const flowers = layout.flowers.filter((p) => !isCovered(p));
const bushes = layout.bushes.filter((p) => !isUnderProp(p));

/** The static world: ground, instanced vegetation near the camera, the camp and the ruins. */
export function ForestScene() {
  const view = useVisibleChunks();
  return (
    <group>
      <Ground />
      <Water />
      <InstancedModel source={NATURE_MODELS.pines} placements={layout.pines} view={view} />
      <InstancedModel source={NATURE_MODELS.broadleaf} placements={layout.broadleaf} view={view} />
      <InstancedModel source={NATURE_MODELS.birches} placements={layout.birches} view={view} />
      <InstancedModel source={NATURE_MODELS.maples} placements={layout.maples} view={view} />
      <InstancedModel source={NATURE_MODELS.deadTreesA} placements={deadTreesA} view={view} />
      <InstancedModel source={NATURE_MODELS.deadTreesB} placements={deadTreesB} view={view} />
      <InstancedModel
        source={NATURE_MODELS.rocks}
        placements={layout.rocks}
        view={view}
        receiveShadow
      />
      <InstancedModel source={NATURE_MODELS.bushes} placements={bushes} view={view} />
      <InstancedModel
        source={NATURE_MODELS.grass}
        placements={grass}
        view={view}
        castShadow={false}
      />
      <InstancedModel
        source={NATURE_MODELS.flowers}
        placements={flowers}
        view={view}
        castShadow={false}
      />
      <Props />
    </group>
  );
}
