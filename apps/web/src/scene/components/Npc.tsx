import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Box3, type Group } from 'three';
import { facingFromDirection, type EnemyId } from '@tiny-realms/engine';
import type { WorldInteractable } from '../../game/interactables';
import { isInView } from '../../game/world/chunks';
import { dampAngle } from '../../game/motion/smoothing';
import { useGameStore } from '../../store/gameStore';
import type { CharacterModel } from '../assets/characterModels';
import { disposeModelMaterials, prepareModel } from '../assets/prepareModel';
import { cameraView } from './cameraView';
import { EnemyName } from './EnemyName';
import { useCombatAnimations } from './useCombatAnimations';

/** How quickly the character turns towards the hero (1/s); slower than the hero itself. */
const TURN_SHARPNESS = 5;
/** The character starts watching the hero a little before the hero is in range. */
const WATCH_MARGIN = 1;

type Props = {
  readonly model: CharacterModel;
  readonly object: WorldInteractable;
  /** Set for a character the hero can fight: it then plays combat clips. */
  readonly enemyId?: EnemyId;
};

/**
 * A standing character (the ranger, the goblin, a villager) playing its idle clip at its map
 * position. It turns towards the hero when the hero comes close or talks to it, and back to its
 * default heading afterwards. A character the hero can fight also plays combat clips, and once defeated it
 * stays lying where it fell. Purely visual: it never changes game state.
 */
export function Npc({ model, object, enemyId }: Props) {
  const { scene, animations } = useGLTF(model.url);
  const character = useMemo(() => prepareModel(scene, model.materialColors), [scene, model]);
  const height = useMemo(
    () => new Box3().setFromObject(character).max.y * model.scale,
    [character, model],
  );
  const root = useRef<Group>(null);
  const { actions, mixer } = useAnimations(animations, root);
  const baseClip = useCallback(() => model.clips.idle, [model]);
  const combat = useCombatAnimations(enemyId ?? null, model, actions, mixer, baseClip);

  useEffect(() => () => disposeModelMaterials(character), [character]);

  useEffect(() => {
    const idle = actions[model.clips.idle];
    if (!idle) throw new Error(`Animation clip "${model.clips.idle}" not found in ${model.url}`);
    idle.reset().play();
    return () => {
      idle.stop();
    };
  }, [actions, model]);

  useFrame(({ camera, size }, delta) => {
    const group = root.current;
    if (!group) return;
    // The shadow camera sees much further than the screen: it would draw the whole village.
    group.visible = isInView(cameraView(camera, size), object.position);
    // A fallen character no longer turns.
    if (combat.current.down) return;
    const { player, dialogue } = useGameStore.getState();
    const dx = player.position.x - object.position.x;
    const dz = player.position.z - object.position.z;
    const watching =
      dialogue?.objectId === object.id ||
      Math.hypot(dx, dz) <= object.interactionRange + WATCH_MARGIN;
    const target = watching ? facingFromDirection({ x: dx, z: dz }) : object.facing;
    group.rotation.y = dampAngle(group.rotation.y, target, TURN_SHARPNESS, delta);
  });

  return (
    <group
      ref={root}
      name={object.id}
      position={[object.position.x, 0, object.position.z]}
      rotation-y={object.facing}
    >
      <primitive object={character} scale={model.scale} />
      {enemyId && <EnemyName id={enemyId} height={height} />}
    </group>
  );
}
