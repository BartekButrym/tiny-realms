import type { Vec2 } from '@tiny-realms/engine';

/** Screen-relative movement intent: "up" means up the screen, not a world axis. */
export type MovementKeys = {
  readonly up: boolean;
  readonly down: boolean;
  readonly left: boolean;
  readonly right: boolean;
  readonly sprint: boolean;
};

export const NO_MOVEMENT: MovementKeys = {
  up: false,
  down: false,
  left: false,
  right: false,
  sprint: false,
};

/** Key codes (layout independent: `KeyW` is the same physical key on AZERTY). */
export const MOVEMENT_KEY_CODES: Readonly<Record<string, keyof MovementKeys>> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
};

/**
 * World directions of the screen axes for the fixed isometric camera, which looks from
 * +X/+Z towards -X/-Z (see IsometricCamera): up the screen is -X/-Z, right is +X/-Z.
 */
const SCREEN_UP: Vec2 = { x: -Math.SQRT1_2, z: -Math.SQRT1_2 };
const SCREEN_RIGHT: Vec2 = { x: Math.SQRT1_2, z: -Math.SQRT1_2 };

/**
 * Converts pressed keys to a unit world direction on the X/Z plane, or zero when there is
 * no input (or opposite keys cancel out).
 */
export function worldDirectionFromKeys(keys: MovementKeys): Vec2 {
  const vertical = Number(keys.up) - Number(keys.down);
  const horizontal = Number(keys.right) - Number(keys.left);
  const x = SCREEN_UP.x * vertical + SCREEN_RIGHT.x * horizontal;
  const z = SCREEN_UP.z * vertical + SCREEN_RIGHT.z * horizontal;
  const length = Math.hypot(x, z);
  // `+ 0` turns -0 into 0, so "no input" is always exactly { x: 0, z: 0 }.
  return length === 0 ? { x: 0, z: 0 } : { x: x / length + 0, z: z / length + 0 };
}
