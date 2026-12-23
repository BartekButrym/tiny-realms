import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { AnimationAction } from 'three';
import { PLAYER_MOVEMENT, type ActorMovement } from '@tiny-realms/engine';
import type { WalkerModel } from '../assets/characterModels';

/** Cross-fade between idle, walk and run, in seconds. */
const FADE_SECONDS = 0.2;

export type Gait = 'idle' | 'walk' | 'run';
export type Actions = Readonly<Record<string, AnimationAction | null>>;

export function gaitOf({ moving, sprinting }: ActorMovement): Gait {
  if (!moving) return 'idle';
  return sprinting ? 'run' : 'walk';
}

export function gaitClip(model: WalkerModel, gait: Gait): string {
  return gait === 'run' ? model.run.clip : model.clips[gait];
}

export function requireAction(actions: Actions, name: string, url: string): AnimationAction {
  const action = actions[name];
  if (!action) throw new Error(`Animation clip "${name}" not found in ${url}`);
  return action;
}

/**
 * Standing, walking and running of a character that walks as the hero does: the hero and the
 * companion. The returned ref holds the current gait, and `changeGait` blends into another one.
 */
export function useGait(model: WalkerModel, actions: Actions) {
  const gait: RefObject<Gait> = useRef<Gait>('idle');

  useEffect(() => {
    const idle = requireAction(actions, model.clips.idle, model.url);
    const walk = requireAction(actions, model.clips.walk, model.url);
    const run = requireAction(actions, model.run.clip, model.url);
    // Playback rate follows the movement speed, so changing the speed keeps the feet planted.
    const { speed, sprintFactor } = PLAYER_MOVEMENT;
    walk.timeScale = speed / model.walkClipSpeed;
    run.timeScale = (speed * sprintFactor) / model.run.clipSpeed;
    idle.reset().play();
    gait.current = 'idle';
    return () => {
      idle.stop();
      walk.stop();
      run.stop();
    };
  }, [actions, model]);

  const changeGait = useCallback(
    (next: Gait) => {
      const previous = gait.current;
      if (next === previous) return;
      gait.current = next;
      const from = actions[gaitClip(model, previous)];
      const to = actions[gaitClip(model, next)];
      if (!from || !to) return;
      // Between walking and running the legs carry on from the same point of the stride.
      const stride = from.time / from.getClip().duration;
      from.fadeOut(FADE_SECONDS);
      to.reset().fadeIn(FADE_SECONDS).play();
      if (previous !== 'idle' && next !== 'idle') to.time = stride * to.getClip().duration;
    },
    [actions, model],
  );

  return { gait, changeGait };
}
