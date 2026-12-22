import { afterEach, describe, expect, it } from 'vitest';
import { KeyboardMovementInput } from './keyboard';
import { NO_MOVEMENT, worldDirectionFromKeys, type MovementKeys } from './movementInput';

const keys = (pressed: Partial<MovementKeys>): MovementKeys => ({ ...NO_MOVEMENT, ...pressed });
const H = Math.SQRT1_2;

describe('worldDirectionFromKeys', () => {
  it.each([
    ['up', keys({ up: true }), { x: -H, z: -H }],
    ['down', keys({ down: true }), { x: H, z: H }],
    ['right', keys({ right: true }), { x: H, z: -H }],
    ['left', keys({ left: true }), { x: -H, z: H }],
    ['up + right', keys({ up: true, right: true }), { x: 0, z: -1 }],
    ['down + left', keys({ down: true, left: true }), { x: 0, z: 1 }],
  ])('maps %s to the matching screen direction', (_, input, expected) => {
    const direction = worldDirectionFromKeys(input);
    expect(direction.x).toBeCloseTo(expected.x);
    expect(direction.z).toBeCloseTo(expected.z);
    expect(Math.hypot(direction.x, direction.z)).toBeCloseTo(1);
  });

  it('returns zero without input or when opposite keys cancel out', () => {
    expect(worldDirectionFromKeys(NO_MOVEMENT)).toEqual({ x: 0, z: 0 });
    expect(worldDirectionFromKeys(keys({ up: true, down: true }))).toEqual({ x: 0, z: 0 });
    expect(worldDirectionFromKeys(keys({ left: true, right: true }))).toEqual({ x: 0, z: 0 });
  });
});

describe('KeyboardMovementInput', () => {
  let input: KeyboardMovementInput | undefined;
  afterEach(() => input?.dispose());

  const press = (code: string, type: 'keydown' | 'keyup' = 'keydown', repeat = false) => {
    const event = new KeyboardEvent(type, { code, repeat, cancelable: true });
    window.dispatchEvent(event);
    return event;
  };

  it('tracks WASD and arrow keys', () => {
    input = new KeyboardMovementInput();
    press('KeyW');
    press('ArrowRight');
    expect(input.keys()).toEqual(keys({ up: true, right: true }));
    press('KeyW', 'keyup');
    expect(input.keys()).toEqual(keys({ right: true }));
  });

  it.each(['ShiftLeft', 'ShiftRight'])('sprints while %s is held', (shift) => {
    input = new KeyboardMovementInput();
    press(shift);
    press('KeyW');
    expect(input.keys()).toEqual(keys({ up: true, sprint: true }));
    press(shift, 'keyup');
    expect(input.keys()).toEqual(keys({ up: true }));
  });

  it('prevents arrow keys from scrolling the page', () => {
    input = new KeyboardMovementInput();
    expect(press('ArrowDown').defaultPrevented).toBe(true);
    expect(press('KeyE').defaultPrevented).toBe(false);
  });

  it('releases all keys when the window loses focus', () => {
    input = new KeyboardMovementInput();
    press('KeyA');
    window.dispatchEvent(new Event('blur'));
    expect(input.keys()).toEqual(NO_MOVEMENT);
  });

  it.each([
    ['KeyW', 'KeyS', { up: true }, { down: true }],
    ['ArrowDown', 'ArrowUp', { down: true }, { up: true }],
    ['KeyA', 'KeyD', { left: true }, { right: true }],
    ['ArrowRight', 'KeyA', { right: true }, { left: true }],
  ])('with %s still held, %s turns the hero around', (held, pressed, before, after) => {
    input = new KeyboardMovementInput();
    press(held);
    press(pressed);
    expect(input.keys()).toEqual(keys(after));
    press(held, 'keydown', true);
    expect(input.keys()).toEqual(keys(after));
    press(pressed, 'keyup');
    expect(input.keys()).toEqual(keys(before));
  });

  it('keeps going while one of two keys for the same direction is held', () => {
    input = new KeyboardMovementInput();
    press('KeyS');
    press('ArrowDown');
    press('ArrowDown', 'keyup');
    expect(input.keys()).toEqual(keys({ down: true }));
  });

  it('obeys a key pressed again after its release got lost', () => {
    input = new KeyboardMovementInput();
    press('KeyW');
    press('KeyS');
    press('KeyW');
    expect(input.keys()).toEqual(keys({ up: true }));
  });

  it('releases all keys when a context menu opens, which swallows their keyup', () => {
    input = new KeyboardMovementInput();
    press('KeyW');
    window.dispatchEvent(new Event('contextmenu'));
    expect(input.keys()).toEqual(NO_MOVEMENT);
  });

  it('stops listening after dispose', () => {
    input = new KeyboardMovementInput();
    input.dispose();
    press('KeyS');
    expect(input.keys()).toEqual(NO_MOVEMENT);
  });
});
