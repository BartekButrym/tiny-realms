import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Mesh, MeshStandardMaterial, type Group } from 'three';
import { COMPANION_ID, isCompanionFollowing } from '@tiny-realms/engine';
import { dampAngle } from '../../game/motion/smoothing';
import { useGameStore } from '../../store/gameStore';
import { MIRA_MODEL } from '../assets/characterModels';
import { disposeModelMaterials, prepareModel } from '../assets/prepareModel';
import { useCombatAnimations } from './useCombatAnimations';
import { gaitClip, gaitOf, useGait } from './useGait';

/** How quickly she turns to where she walks or looks (1/s). */
const TURN_SHARPNESS = 10;
/** How long she takes to fade when she goes in view of the hero, for example in a dead end. */
const FADE_SECONDS = 0.7;

/**
 * Mira at the hero's side. Where she is comes from the store, which moves her along the hero's
 * trail and to her place in a fight; this only draws her there, with the clips of the fight.
 */
function Mira() {
  const { scene, animations } = useGLTF(MIRA_MODEL.url);
  const { character, materials } = useMemo(() => {
    const model = prepareModel(scene, MIRA_MODEL.materialColors);
    const own: MeshStandardMaterial[] = [];
    model.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      for (const material of [child.material].flat()) {
        if (!(material instanceof MeshStandardMaterial)) continue;
        // Always in the transparent pass, as a building: switching would compile a new shader.
        material.transparent = true;
        own.push(material);
      }
    });
    return { character: model, materials: own };
  }, [scene]);
  /** 0 until she has been seen, so that nothing fades that was never there. */
  const opacity = useRef(0);
  const root = useRef<Group>(null);
  const { actions, mixer } = useAnimations(animations, root);
  const { gait, changeGait } = useGait(MIRA_MODEL, actions);
  const baseClip = useCallback(() => gaitClip(MIRA_MODEL, gait.current), [gait]);
  const combat = useCombatAnimations(COMPANION_ID, MIRA_MODEL, actions, mixer, baseClip);

  useEffect(() => () => disposeModelMaterials(character), [character]);

  useLayoutEffect(() => {
    const group = root.current;
    const { companion } = useGameStore.getState();
    if (!group || !companion) return;
    const { position, facing } = companion.actor;
    group.position.set(position.x, 0, position.z);
    group.rotation.y = facing;
  }, []);

  useFrame((_, delta) => {
    const group = root.current;
    const { companion } = useGameStore.getState();
    if (!group) return;
    const shown = companion ? 1 : Math.max(0, opacity.current - delta / FADE_SECONDS);
    if (shown !== opacity.current) {
      opacity.current = shown;
      for (const material of materials) material.opacity = shown;
    }
    group.visible = shown > 0;
    if (!companion) return;
    const { actor } = companion;
    group.position.set(actor.position.x, 0, actor.position.z);
    group.rotation.y = dampAngle(group.rotation.y, actor.facing, TURN_SHARPNESS, delta);
    const next = gaitOf(actor);
    if (next === gait.current || combat.current.down) return;
    if (combat.current.playing) {
      // Walking off ends a clip of the fight, which returns to the walk itself.
      gait.current = next;
      combat.current.interrupt();
      return;
    }
    changeGait(next);
  });

  return (
    <group ref={root} name="companion">
      <primitive object={character} scale={MIRA_MODEL.scale} />
    </group>
  );
}

/** The companion while she follows, and until she is out of sight when sent away; her model loads without taking the world off the screen. */
export function Companion() {
  const isThere = useGameStore(
    (state) => isCompanionFollowing(state.shownRules) || state.companion !== null,
  );
  // She stays a moment longer to fade.
  const [lingers, setLingers] = useState(false);
  if (isThere && !lingers) setLingers(true);
  useEffect(() => {
    if (isThere || !lingers) return;
    const timer = setTimeout(() => setLingers(false), FADE_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [isThere, lingers]);
  if (!isThere && !lingers) return null;
  return (
    <Suspense fallback={null}>
      <Mira />
    </Suspense>
  );
}
