import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { KeyboardMovementInput } from '../../game/input/keyboard';
import { worldDirectionFromKeys } from '../../game/input/movementInput';
import { useGameStore } from '../../store/gameStore';

/**
 * Runs before every other frame callback (negative priority keeps automatic rendering):
 * reads the keyboard and asks the engine, through the store, to move the hero, then the companion and
 * the free-roaming enemies. Renderers and the camera then read the updated state in the same frame.
 */
const INPUT_PRIORITY = -1;

export function PlayerController() {
  const input = useRef<KeyboardMovementInput | null>(null);

  useEffect(() => {
    const keyboard = new KeyboardMovementInput(window);
    input.current = keyboard;
    return () => {
      keyboard.dispose();
      input.current = null;
    };
  }, []);

  useFrame((_, delta) => {
    const keyboard = input.current;
    if (!keyboard) return;
    const keys = keyboard.keys();
    const { movePlayer, moveCompanion, passTime } = useGameStore.getState();
    movePlayer(worldDirectionFromKeys(keys), delta, keys.sprint);
    moveCompanion(delta);
    passTime(delta);
  }, INPUT_PRIORITY);

  return null;
}
