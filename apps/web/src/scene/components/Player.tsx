import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { AnimationAction, Group } from 'three';
import { PLAYER_MOVEMENT } from '@tiny-realms/engine';
import { dampAngle } from '../../game/motion/smoothing';
import { useGameStore } from '../../store/gameStore';
import { HERO_MODEL } from '../assets/characterModels';
import { disposeModelMaterials, prepareModel } from '../assets/prepareModel';
import { useCombatAnimations } from './useCombatAnimations';

/** How quickly the hero turns to face the movement direction (1/s). */
const TURN_SHARPNESS = 14;
/** Cross-fade between idle and walk, in seconds. */
const FADE_SECONDS = 0.2;

useGLTF.preload(HERO_MODEL.url);

function requireAction(action: AnimationAction | null | undefined, name: string): AnimationAction {
  if (!action) throw new Error(`Animation clip "${name}" not found in ${HERO_MODEL.url}`);
  return action;
}

/**
 * The hero's visual: follows the engine's player state every frame, turns smoothly towards
 * the movement direction and blends between the idle and walk clips. In a fight it swings,
 * flinches, falls or cheers (`useCombatAnimations`). It never changes game state.
 */
export function Player() {
  const { scene, animations } = useGLTF(HERO_MODEL.url);
  const character = useMemo(() => prepareModel(scene, HERO_MODEL.materialColors), [scene]);
  const root = useRef<Group>(null);
  const { actions, mixer } = useAnimations(animations, root);
  const walking = useRef(false);
  const baseClip = useCallback(
    () => (walking.current ? HERO_MODEL.clips.walk : HERO_MODEL.clips.idle),
    [],
  );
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
    const idle = requireAction(actions[HERO_MODEL.clips.idle], HERO_MODEL.clips.idle);
    const walk = requireAction(actions[HERO_MODEL.clips.walk], HERO_MODEL.clips.walk);
    // Playback rate follows the movement speed, so changing the speed keeps the feet planted.
    walk.timeScale = PLAYER_MOVEMENT.speed / HERO_MODEL.walkClipSpeed;
    idle.reset().play();
    walking.current = false;
    return () => {
      idle.stop();
      walk.stop();
    };
  }, [actions]);

  useFrame((_, delta) => {
    const group = root.current;
    if (!group) return;
    const { player } = useGameStore.getState();
    group.position.set(player.position.x, 0, player.position.z);
    group.rotation.y = dampAngle(group.rotation.y, player.facing, TURN_SHARPNESS, delta);

    if (player.moving !== walking.current) {
      walking.current = player.moving;
      // Walking off ends a combat clip (the victory cheer); it returns to the walk itself.
      if (combat.current.playing) {
        combat.current.interrupt();
        return;
      }
      const idle = actions[HERO_MODEL.clips.idle];
      const walk = actions[HERO_MODEL.clips.walk];
      const [from, to] = player.moving ? [idle, walk] : [walk, idle];
      from?.fadeOut(FADE_SECONDS);
      to?.reset().fadeIn(FADE_SECONDS).play();
    }
  });

  return (
    <group ref={root} name="player">
      <primitive object={character} scale={HERO_MODEL.scale} />
    </group>
  );
}
