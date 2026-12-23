import { useAnimations, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Box3, type Group } from 'three';
import {
  facingFromDirection,
  hasEnemyLeft,
  isEnemyStanding,
  type EnemyId,
  type Vec2,
} from '@tiny-realms/engine';
import { enemyInfo } from '../../game/combat/enemyInfo';
import { dampAngle } from '../../game/motion/smoothing';
import { isInView } from '../../game/world/chunks';
import { enemiesAt, enemyPosition, exitOf } from '../../game/world/enemies';
import type { PlaceId } from '../../game/world/places';
import { poolDistance } from '../../game/world/gloomfen';
import { waterDistance } from '../../game/world/water';
import { useGameStore, type GameStoreState } from '../../store/gameStore';
import { ENEMY_MODELS, type CharacterModel } from '../assets/characterModels';
import { disposeModelMaterials, prepareModel } from '../assets/prepareModel';
import { cameraView } from './cameraView';
import { EnemyName } from './EnemyName';
import { useCombatAnimations } from './useCombatAnimations';

/** How quickly an enemy turns where it walks, or towards the hero (1/s). */
const TURN_SHARPNESS = 7;
/** How fast an enemy steps up to the hero and walks back, in map units per second. */
const STEP_UP_SPEED = 3.2;
/** Cross-fade between standing and walking, in seconds. */
const FADE_SECONDS = 0.2;
/** Stepping up to the hero is quicker than a walk; faster than this it only looks frantic. */
const MAX_WALK_RATE = 2.5;
/** Slower than this is standing. */
const STANDING_SPEED = 0.05;
/** How steeply and how far an enemy that leaves through the water goes under. */
const SINK_SLOPE = 0.6;
const SINK_DEPTH = 0.8;
/** Into a grave or a shaft: how fast it goes, and how deep it is at the exit (over its head). */
const HOLES = { grave: { speed: 1.1, depth: 1.3 }, shaft: { speed: 3.2, depth: 1.9 } } as const;
/** So far from the exit it begins to go down. */
const HOLE_REACH = 1.3;

/** The hero has made it go, and has seen the roll that did it. */
const isLeaving = ({ shownRules }: GameStoreState, id: EnemyId) =>
  isEnemyStanding(shownRules, id) && hasEnemyLeft(shownRules, id);

/** Beside the hero in a fight, on its way out when it leaves, on its route or spot otherwise. */
function placeOf(state: GameStoreState, id: EnemyId) {
  const { stances, rules, worldClock } = state;
  const exit = isLeaving(state, id) ? exitOf(id) : null;
  return exit?.at ?? stances[id] ?? enemyPosition(rules, id, worldClock) ?? { x: 0, z: 0 };
}

/** How far under the water or the ground an enemy is on its way out. */
function sunkDepth(id: EnemyId, p: Vec2): number {
  const exit = exitOf(id);
  if (exit && exit.sinksInto !== 'water') {
    const left = Math.hypot(exit.at.x - p.x, exit.at.z - p.z) / HOLE_REACH;
    return Math.max(0, 1 - left) * HOLES[exit.sinksInto].depth;
  }
  const depth = -Math.min(waterDistance(p), poolDistance(p));
  return Math.min(SINK_DEPTH, Math.max(0, depth) * SINK_SLOPE);
}

/**
 * One enemy: it walks its route or stands on its spot, steps up to the hero for a fight, and then
 * plays its combat clips. A fallen one stays where it fell, one that leaves is gone at its exit.
 * Purely visual: the store decides where it is.
 */
function RoamingEnemy({ id, model }: { readonly id: EnemyId; readonly model: CharacterModel }) {
  const { scene, animations } = useGLTF(model.url);
  const character = useMemo(() => prepareModel(scene, model.materialColors), [scene, model]);
  const height = useMemo(
    () => new Box3().setFromObject(character).max.y * model.scale,
    [character, model],
  );
  const root = useRef<Group>(null);
  const { actions, mixer } = useAnimations(animations, root);
  const clip = useRef(model.clips.idle);
  const baseClip = useCallback(() => clip.current, []);
  const combat = useCombatAnimations(id, model, actions, mixer, baseClip);

  useEffect(() => () => disposeModelMaterials(character), [character]);

  useLayoutEffect(() => {
    const at = placeOf(useGameStore.getState(), id);
    root.current?.position.set(at.x, 0, at.z);
  }, [id]);

  useEffect(() => {
    const { idle, walk } = model.clips;
    for (const name of [idle, walk]) {
      if (!actions[name]) throw new Error(`Animation clip "${name}" not found in ${model.url}`);
    }
    clip.current = idle;
    actions[idle]?.reset().play();
    return () => {
      actions[idle]?.stop();
      actions[walk]?.stop();
    };
  }, [actions, model]);

  useFrame(({ camera, size }, delta) => {
    const group = root.current;
    if (!group) return;
    group.visible = isInView(cameraView(camera, size), {
      x: group.position.x,
      z: group.position.z,
    });
    if (combat.current.down || delta <= 0) return;

    const state = useGameStore.getState();
    const at = placeOf(state, id);
    const dx = at.x - group.position.x;
    const dz = at.z - group.position.z;
    const distance = Math.hypot(dx, dz);
    const leaving = isLeaving(state, id);
    const into = leaving ? (exitOf(id)?.sinksInto ?? 'water') : 'water';
    const step = Math.min(distance, (into === 'water' ? STEP_UP_SPEED : HOLES[into].speed) * delta);
    if (distance > 0) {
      group.position.x += (dx / distance) * step;
      group.position.z += (dz / distance) * step;
    }
    if (leaving && step === distance) group.visible = false;
    const { x, z } = group.position;
    group.position.y = leaving ? -sunkDepth(id, { x, z }) : 0;
    const speed = step / delta;
    const walking = speed > STANDING_SPEED;

    const { position: hero } = state.player;
    const fighting = state.stances[id] !== undefined;
    if (walking || fighting) {
      const towards = walking
        ? { x: dx, z: dz }
        : { x: hero.x - group.position.x, z: hero.z - group.position.z };
      group.rotation.y = dampAngle(
        group.rotation.y,
        facingFromDirection(towards),
        TURN_SHARPNESS,
        delta,
      );
    }

    const { idle, walk } = model.clips;
    if (idle === walk) return;
    const walkAction = actions[walk];
    if (walking && walkAction) {
      walkAction.timeScale = Math.min(speed / model.walkClipSpeed, MAX_WALK_RATE);
    }
    const next = walking ? walk : idle;
    if (next === clip.current) return;
    const previous = clip.current;
    clip.current = next;
    // A combat clip goes back to the new one by itself.
    if (combat.current.playing) return;
    actions[previous]?.fadeOut(FADE_SECONDS);
    actions[next]?.reset().fadeIn(FADE_SECONDS).play();
  });

  return (
    <group ref={root} name={id}>
      <primitive object={character} scale={model.scale} />
      <EnemyName id={id} height={height} />
    </group>
  );
}

/** Whoever was beaten or left before the place was loaded is not there any more. */
function UnlessGone({ id }: { readonly id: EnemyId }) {
  const there = useGameStore(({ rules }) => isEnemyStanding(rules, id) && !hasEnemyLeft(rules, id));
  const [gone] = useState(!there);
  if (gone && !there) return null;
  return <RoamingEnemy id={id} model={ENEMY_MODELS[enemyInfo(id).kind]} />;
}

/** The enemies of a place. */
export function RoamingEnemies({ place }: { readonly place: PlaceId }) {
  return enemiesAt(place).map((id) => <UnlessGone key={id} id={id} />);
}
