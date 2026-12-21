import { useGLTF } from '@react-three/drei';
import { useMemo } from 'react';
import { InstancedModel } from './components/InstancedModel';
import { Ground } from './components/Ground';
import { NATURE_MODELS, NATURE_MODEL_URLS } from './assets/natureModels';
import { generateForestLayout, isBackdrop, type Placement } from './forest/layout';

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

/** Static Forgotten Forest set dressing: ground and instanced vegetation. */
export function ForestScene() {
  const layout = useMemo(
    () =>
      generateForestLayout({
        pines: NATURE_MODELS.pines.nodes.length,
        broadleaf: NATURE_MODELS.broadleaf.nodes.length,
        deadTrees: DEAD_TREES_PER_FILE + NATURE_MODELS.deadTreesB.nodes.length,
        rocks: NATURE_MODELS.rocks.nodes.length,
        bushes: NATURE_MODELS.bushes.nodes.length,
        grass: NATURE_MODELS.grass.nodes.length,
        flowers: NATURE_MODELS.flowers.nodes.length,
      }),
    [],
  );

  const pines = useMemo(() => splitByShadow(layout.pines), [layout]);
  const broadleaf = useMemo(() => splitByShadow(layout.broadleaf), [layout]);

  // Dead tree variants are split across two files: 0-4 in file A, 5-9 in file B.
  const deadTreesA = useMemo(
    () => layout.deadTrees.filter((p) => p.variant < DEAD_TREES_PER_FILE),
    [layout],
  );
  const deadTreesB = useMemo(
    () =>
      layout.deadTrees
        .filter((p) => p.variant >= DEAD_TREES_PER_FILE)
        .map((p) => ({ ...p, variant: p.variant - DEAD_TREES_PER_FILE })),
    [layout],
  );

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
      <InstancedModel source={NATURE_MODELS.bushes} placements={layout.bushes} />
      <InstancedModel source={NATURE_MODELS.grass} placements={layout.grass} castShadow={false} />
      <InstancedModel
        source={NATURE_MODELS.flowers}
        placements={layout.flowers}
        castShadow={false}
      />
    </group>
  );
}
