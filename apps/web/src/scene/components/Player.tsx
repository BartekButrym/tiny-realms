import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Mesh, MeshStandardMaterial, type AnimationAction, type Group, type Object3D } from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { PLAYER_MOVEMENT } from '@tiny-realms/engine';
import { dampAngle } from '../../game/motion/smoothing';
import { useGameStore } from '../../store/gameStore';
import { HERO_MODEL, type CharacterModel } from '../assets/characterModels';

/** How quickly the hero turns to face the movement direction (1/s). */
const TURN_SHARPNESS = 14;
/** Cross-fade between idle and walk, in seconds. */
const FADE_SECONDS = 0.2;

useGLTF.preload(HERO_MODEL.url);

/** Clones the cached model (skeleton included) and applies the manifest's material fixes. */
function prepareCharacter(source: Object3D, model: CharacterModel): Object3D {
  const character = cloneSkinned(source);
  character.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    child.castShadow = true;
    const materials: unknown[] = Array.isArray(child.material) ? child.material : [child.material];
    const prepared = materials.map((material) => {
      if (!(material instanceof MeshStandardMaterial)) return material;
      const copy = material.clone();
      copy.roughness = 1;
      copy.metalness = 0;
      const color = model.materialColors?.[copy.name];
      if (color) copy.color.set(color);
      return copy;
    });
    child.material = Array.isArray(child.material) ? prepared : prepared[0];
  });
  return character;
}

function requireAction(action: AnimationAction | null | undefined, name: string): AnimationAction {
  if (!action) throw new Error(`Animation clip "${name}" not found in ${HERO_MODEL.url}`);
  return action;
}

/**
 * The hero's visual: follows the engine's player state every frame, turns smoothly towards
 * the movement direction and blends between the idle and walk clips. It never changes
 * game state.
 */
export function Player() {
  const { scene, animations } = useGLTF(HERO_MODEL.url);
  const character = useMemo(() => prepareCharacter(scene, HERO_MODEL), [scene]);
  const root = useRef<Group>(null);
  const { actions } = useAnimations(animations, root);
  const walking = useRef(false);

  useEffect(
    () => () => {
      character.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        const materials: unknown[] = Array.isArray(child.material)
          ? child.material
          : [child.material];
        for (const material of materials) {
          if (material instanceof MeshStandardMaterial) material.dispose();
        }
      });
    },
    [character],
  );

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
