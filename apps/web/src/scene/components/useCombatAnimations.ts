import { useEffect, useRef } from 'react';
import { LoopOnce, type AnimationAction, type AnimationMixer } from 'three';
import { combatPose, strikeCue, type CombatPose } from '../../game/combat/combatCues';
import type { CombatSide } from '../../game/dice/rollDisplay';
import { useGameStore } from '../../store/gameStore';
import type { CharacterModel, CombatClips } from '../assets/characterModels';

/** Cross-fade into and out of a combat clip, in seconds. */
const FADE_SECONDS = 0.12;
/** The target flinches a moment after the swing starts, when the blow would land. */
const HIT_DELAY_MS = 250;

type Actions = Readonly<Record<string, AnimationAction | null>>;

/**
 * Plays the short combat clips of one character: a swing or a flinch when an attack roll is
 * revealed on the dice panel, a fall (held) at 0 HP, a cheer after a won fight. Decisions come
 * from `strikeCue` and `combatPose`; this hook only drives the mixer and never changes state.
 *
 * `baseClip` names the clip to return to (idle, or walk for a hero already moving). The
 * returned ref says whether a combat clip is still playing, and `interrupt` ends it early.
 */
export function useCombatAnimations(
  /** Null for characters that never fight (the ranger). */
  side: CombatSide | null,
  model: CharacterModel,
  actions: Actions,
  mixer: AnimationMixer,
  baseClip: () => string,
) {
  const control = useRef({ playing: false, down: false, interrupt: () => {} });

  useEffect(() => {
    if (!side || !model.combatClips) return;
    // Narrowed once, for the functions below.
    const fighter: CombatSide = side;
    const clips: CombatClips = model.combatClips;
    const ctl = control.current;
    let current: AnimationAction | null = null;
    let pose: CombatPose = null;
    let lastRollId: number | null = null;
    let hitTimer: number | undefined;

    const base = () => actions[baseClip()] ?? null;

    function play(name: string) {
      const action = actions[name];
      if (!action) throw new Error(`Animation clip "${name}" not found in ${model.url}`);
      if (current && current !== action) current.fadeOut(FADE_SECONDS);
      base()?.fadeOut(FADE_SECONDS);
      action.reset();
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
      action.fadeIn(FADE_SECONDS).play();
      current = action;
      ctl.playing = true;
    }

    function backToBase() {
      if (!current) return;
      current.fadeOut(FADE_SECONDS);
      base()?.reset().fadeIn(FADE_SECONDS).play();
      current = null;
      ctl.playing = false;
    }

    const onFinished = (event: { action: AnimationAction }) => {
      // A fallen character stays down; anything else goes back to standing.
      if (event.action === current && pose !== 'down') backToBase();
    };
    mixer.addEventListener('finished', onFinished);
    ctl.interrupt = () => {
      if (pose !== 'down') backToBase();
    };

    function update() {
      const state = useGameStore.getState();
      const rolling = state.pendingRolls.length > 0;
      const nextPose = combatPose(state.shownRules, state.combatResult, rolling, fighter);
      if (nextPose !== pose) {
        pose = nextPose;
        ctl.down = pose === 'down';
        if (pose === 'down') play(clips.down);
        else if (pose === 'victory' && clips.victory) play(clips.victory);
        else backToBase(); // back on its feet: a restart
        return;
      }
      if (pose === 'down') return;

      const roll = state.pendingRolls[0];
      if (!roll || state.rollPhase !== 'settled' || roll.id === lastRollId) return;
      lastRollId = roll.id;
      const cue = strikeCue(roll, fighter);
      if (cue === 'attack') play(clips.attack);
      if (cue === 'hit') {
        window.clearTimeout(hitTimer);
        hitTimer = window.setTimeout(() => play(clips.hit), HIT_DELAY_MS);
      }
    }

    update();
    const unsubscribe = useGameStore.subscribe(update);
    return () => {
      unsubscribe();
      window.clearTimeout(hitTimer);
      mixer.removeEventListener('finished', onFinished);
      current?.stop();
      ctl.playing = false;
      ctl.down = false;
      ctl.interrupt = () => {};
    };
  }, [side, model, actions, mixer, baseClip]);

  return control;
}
