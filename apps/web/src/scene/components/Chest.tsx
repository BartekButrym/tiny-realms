import { useAnimations, useGLTF } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import { LoopOnce, type Group } from 'three';
import type { ForestInteractable } from '../../game/interactables';
import { useGameStore } from '../../store/gameStore';
import { disposeModelMaterials, prepareModel } from '../assets/prepareModel';
import { CHEST_CLIPS, type PropModel } from '../assets/propModels';

type Props = {
  readonly model: PropModel;
  readonly object: ForestInteractable;
};

/**
 * The camp chest. Its lid follows the opened flag the player has seen (`shownRules`): it
 * swings open once when the chest is opened, and simply rests open or closed otherwise (after
 * a restart or a loaded game). Purely visual: it never changes game state.
 */
export function Chest({ model, object }: Props) {
  const { scene, animations } = useGLTF(model.url);
  const chest = useMemo(() => prepareModel(scene), [scene]);
  const root = useRef<Group>(null);
  const { actions } = useAnimations(animations, root);
  const opened = useGameStore((state) => state.shownRules.chest.opened);
  const wasOpened = useRef<boolean | null>(null);

  useEffect(() => () => disposeModelMaterials(chest), [chest]);

  useEffect(() => {
    const swing = wasOpened.current === false && opened;
    wasOpened.current = opened;
    const clip = swing ? CHEST_CLIPS.open : opened ? CHEST_CLIPS.opened : CHEST_CLIPS.closed;
    const action = actions[clip];
    if (!action) throw new Error(`Animation clip "${clip}" not found in ${model.url}`);
    action.reset();
    if (swing) {
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    action.play();
    return () => {
      action.stop();
    };
  }, [actions, opened, model]);

  return (
    <group
      ref={root}
      name={object.id}
      position={[object.position.x, 0, object.position.z]}
      rotation-y={object.facing}
      scale={model.scale}
    >
      <primitive object={chest} />
    </group>
  );
}
