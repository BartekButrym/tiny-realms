import { useGLTF } from '@react-three/drei';
import { FOREST_LAYOUT as layout } from '../game/forestMap';
import { FOREST_INTERACTABLES } from '../game/interactables';
import { InstancedModel } from './components/InstancedModel';
import { Ground } from './components/Ground';
import { NATURE_MODELS, NATURE_MODEL_URLS } from './assets/natureModels';
import { isBackdrop, type Placement } from './forest/layout';
import { isUnderProp } from './forest/props';
import { Props } from './components/Props';

const DEAD_TREES_PER_FILE = NATURE_MODELS.deadTreesA.nodes.length;

/** Splits trees into the detailed core (casts shadows) and the backdrop ring (no shadows). */
function splitByShadow(placements: readonly Placement[]) {
  return {
    core: placements.filter((p) => !isBackdrop(p)),
    backdrop: placements.filter((p) => isBackdrop(p)),
  };
}

for (const url of NATURE_MODEL_URLS) {
  useGLTF.preload(url);
}

/** Grass and flowers would poke through the NPCs' feet and the chest: leave a bare patch. */
const BARE_PATCH_MARGIN = 0.15;

function isUnderInteractable(p: Placement): boolean {
  return FOREST_INTERACTABLES.some(
    (object) =>
      Math.hypot(p.x - object.position.x, p.z - object.position.z) <
      object.collisionRadius + BARE_PATCH_MARGIN,
  );
}

// The layout is shared with the collision map (game/forestMap.ts): what is drawn is what blocks.
const pines = splitByShadow(layout.pines);
const broadleaf = splitByShadow(layout.broadleaf);
// Dead tree variants are split across two files: 0-4 in file A, 5-9 in file B.
const deadTreesA = layout.deadTrees.filter((p) => p.variant < DEAD_TREES_PER_FILE);
const deadTreesB = layout.deadTrees
  .filter((p) => p.variant >= DEAD_TREES_PER_FILE)
  .map((p) => ({ ...p, variant: p.variant - DEAD_TREES_PER_FILE }));
const isCovered = (p: Placement) => isUnderInteractable(p) || isUnderProp(p);
const grass = layout.grass.filter((p) => !isCovered(p));
const flowers = layout.flowers.filter((p) => !isCovered(p));
const bushes = layout.bushes.filter((p) => !isUnderProp(p));

/** Static Forgotten Forest set dressing: ground, instanced vegetation, the camp and the ruins. */
export function ForestScene() {
  return (
    <group>
      <Ground />
      <InstancedModel source={NATURE_MODELS.pines} placements={pines.core} />
      <InstancedModel source={NATURE_MODELS.pines} placements={pines.backdrop} castShadow={false} />
      <InstancedModel source={NATURE_MODELS.broadleaf} placements={broadleaf.core} />
      <InstancedModel
        source={NATURE_MODELS.broadleaf}
        placements={broadleaf.backdrop}
        castShadow={false}
      />
      <InstancedModel source={NATURE_MODELS.deadTreesA} placements={deadTreesA} />
      <InstancedModel source={NATURE_MODELS.deadTreesB} placements={deadTreesB} />
      <InstancedModel source={NATURE_MODELS.rocks} placements={layout.rocks} receiveShadow />
      <InstancedModel source={NATURE_MODELS.bushes} placements={bushes} />
      <InstancedModel source={NATURE_MODELS.grass} placements={grass} castShadow={false} />
      <InstancedModel source={NATURE_MODELS.flowers} placements={flowers} castShadow={false} />
      <Props />
    </group>
  );
}
