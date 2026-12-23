import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { LoopOnce, type Group } from 'three';
import { HERO_ID } from '@tiny-realms/engine';
import { dampAngle } from '../../game/motion/smoothing';
import { useGameStore } from '../../store/gameStore';
import { HERO_MODEL } from '../assets/characterModels';
import { disposeModelMaterials, prepareModel } from '../assets/prepareModel';
import { useCombatAnimations } from './useCombatAnimations';
import { gaitClip, gaitOf, requireAction, useGait } from './useGait';

/** How quickly the hero turns to face the movement direction (1/s). */
const TURN_SHARPNESS = 14;
/** Into a jump and out of it: short, as the whole hop takes about half a second. */
const JUMP_FADE_SECONDS = 0.1;

useGLTF.preload(HERO_MODEL.url);

/**
 * The hero's visual: follows the engine's player state every frame, turns smoothly towards
 * the movement direction and blends between the idle, walk and run clips. A jump is only a clip:
 * the hero stays where the engine has it. In a fight it swings, flinches, falls or cheers
 * (`useCombatAnimations`). It never changes the state of the rules.
 */
export function Player() {
  const { scene, animations } = useGLTF(HERO_MODEL.url);
  const character = useMemo(() => prepareModel(scene, HERO_MODEL.materialColors), [scene]);
  const root = useRef<Group>(null);
  const { actions, mixer } = useAnimations(animations, root);
  const { gait, changeGait } = useGait(HERO_MODEL, actions);
  const inAir = useRef(false);
  const baseClip = useCallback(() => gaitClip(HERO_MODEL, gait.current), [gait]);
  const combat = useCombatAnimations(HERO_ID, HERO_MODEL, actions, mixer, baseClip);

  useEffect(() => () => disposeModelMaterials(character), [character]);

  // Place the hero before the first frame so it does not pop in at the origin.
  useLayoutEffect(() => {
    const group = root.current;
    if (!group) return;
    const { player } = useGameStore.getState();
    group.position.set(player.position.x, 0, player.position.z);
    group.rotation.y = player.facing;
  }, []);

  useEffect(() => {
    const jump = requireAction(actions, HERO_MODEL.jump.clip, HERO_MODEL.url);
    jump.setLoop(LoopOnce, 1);
    jump.clampWhenFinished = true;
    inAir.current = false;
    return () => {
      jump.stop();
    };
  }, [actions]);

  useFrame((_, delta) => {
    const group = root.current;
    if (!group) return;
    const { player, jumping, land } = useGameStore.getState();
    group.position.set(player.position.x, 0, player.position.z);
    group.rotation.y = dampAngle(group.rotation.y, player.facing, TURN_SHARPNESS, delta);

    const next = gaitOf(player);
    const jump = actions[HERO_MODEL.jump.clip];
    if (jumping && !inAir.current && jump) {
      if (combat.current.playing) combat.current.interrupt();
      inAir.current = true;
      actions[gaitClip(HERO_MODEL, gait.current)]?.fadeOut(JUMP_FADE_SECONDS);
      jump.reset().fadeIn(JUMP_FADE_SECONDS).play();
      jump.time = HERO_MODEL.jump.takeOff;
    }
    if (inAir.current && jump) {
      // The hero may stop or start running in the air; it lands in the gait it has by then.
      gait.current = next;
      if (jumping && jump.time < HERO_MODEL.jump.landing) return;
      inAir.current = false;
      land();
      jump.fadeOut(JUMP_FADE_SECONDS);
      actions[gaitClip(HERO_MODEL, next)]?.reset().fadeIn(JUMP_FADE_SECONDS).play();
      return;
    }

    if (next !== gait.current) {
      // Walking off ends a combat clip (the victory cheer); it returns to the walk itself.
      if (combat.current.playing) {
        gait.current = next;
        combat.current.interrupt();
        return;
      }
      changeGait(next);
    }
  });

  return (
    <group ref={root} name="player">
      <primitive object={character} scale={HERO_MODEL.scale} />
    </group>
  );
}
