import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { AnimationAction, Group } from 'three';
import { PLAYER_MOVEMENT, type ActorMovement } from '@tiny-realms/engine';
import { dampAngle } from '../../game/motion/smoothing';
import { useGameStore } from '../../store/gameStore';
import { HERO_MODEL } from '../assets/characterModels';
import { disposeModelMaterials, prepareModel } from '../assets/prepareModel';
import { useCombatAnimations } from './useCombatAnimations';

/** How quickly the hero turns to face the movement direction (1/s). */
const TURN_SHARPNESS = 14;
/** Cross-fade between idle, walk and run, in seconds. */
const FADE_SECONDS = 0.2;

useGLTF.preload(HERO_MODEL.url);

type Gait = 'idle' | 'walk' | 'run';

const GAIT_CLIPS: Readonly<Record<Gait, string>> = {
  idle: HERO_MODEL.clips.idle,
  walk: HERO_MODEL.clips.walk,
  run: HERO_MODEL.run.clip,
};

function gaitOf({ moving, sprinting }: ActorMovement): Gait {
  if (!moving) return 'idle';
  return sprinting ? 'run' : 'walk';
}

function requireAction(action: AnimationAction | null | undefined, name: string): AnimationAction {
  if (!action) throw new Error(`Animation clip "${name}" not found in ${HERO_MODEL.url}`);
  return action;
}

/**
 * The hero's visual: follows the engine's player state every frame, turns smoothly towards
 * the movement direction and blends between the idle, walk and run clips. In a fight it swings,
 * flinches, falls or cheers (`useCombatAnimations`). It never changes game state.
 */
export function Player() {
  const { scene, animations } = useGLTF(HERO_MODEL.url);
  const character = useMemo(() => prepareModel(scene, HERO_MODEL.materialColors), [scene]);
  const root = useRef<Group>(null);
  const { actions, mixer } = useAnimations(animations, root);
  const gait = useRef<Gait>('idle');
  const baseClip = useCallback(() => GAIT_CLIPS[gait.current], []);
  const combat = useCombatAnimations('player', HERO_MODEL, actions, mixer, baseClip);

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
    const idle = requireAction(actions[GAIT_CLIPS.idle], GAIT_CLIPS.idle);
    const walk = requireAction(actions[GAIT_CLIPS.walk], GAIT_CLIPS.walk);
    const run = requireAction(actions[GAIT_CLIPS.run], GAIT_CLIPS.run);
    // Playback rate follows the movement speed, so changing the speed keeps the feet planted.
    const { speed, sprintFactor } = PLAYER_MOVEMENT;
    walk.timeScale = speed / HERO_MODEL.walkClipSpeed;
    run.timeScale = (speed * sprintFactor) / HERO_MODEL.run.clipSpeed;
    idle.reset().play();
    gait.current = 'idle';
    return () => {
      idle.stop();
      walk.stop();
      run.stop();
    };
  }, [actions]);

  useFrame((_, delta) => {
    const group = root.current;
    if (!group) return;
    const { player } = useGameStore.getState();
    group.position.set(player.position.x, 0, player.position.z);
    group.rotation.y = dampAngle(group.rotation.y, player.facing, TURN_SHARPNESS, delta);

    const next = gaitOf(player);
    if (next !== gait.current) {
      const previous = gait.current;
      gait.current = next;
      // Walking off ends a combat clip (the victory cheer); it returns to the walk itself.
      if (combat.current.playing) {
        combat.current.interrupt();
        return;
      }
      const from = actions[GAIT_CLIPS[previous]];
      const to = actions[GAIT_CLIPS[next]];
      if (!from || !to) return;
      // Between walking and running the legs carry on from the same point of the stride.
      const stride = from.time / from.getClip().duration;
      from.fadeOut(FADE_SECONDS);
      to.reset().fadeIn(FADE_SECONDS).play();
      if (previous !== 'idle' && next !== 'idle') to.time = stride * to.getClip().duration;
    }
  });

  return (
    <group ref={root} name="player">
      <primitive object={character} scale={HERO_MODEL.scale} />
    </group>
  );
}
