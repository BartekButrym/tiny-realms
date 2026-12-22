import { MOVEMENT_KEY_CODES, type MovementKeys } from './movementInput';

/** True for text fields, where game keys must keep their normal meaning. */
export function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

/**
 * Tracks which movement keys are held. Read it once per frame with `keys()`; it never
 * triggers React renders. Keys are released when the window loses focus, so the hero does
 * not keep walking after Alt+Tab.
 */
export class KeyboardMovementInput {
  private readonly pressed = new Set<keyof MovementKeys>();
  private readonly target: Window;

  constructor(target: Window = window) {
    this.target = target;
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.releaseAll);
  }

  keys(): MovementKeys {
    return {
      up: this.pressed.has('up'),
      down: this.pressed.has('down'),
      left: this.pressed.has('left'),
      right: this.pressed.has('right'),
      sprint: this.pressed.has('sprint'),
    };
  }

  dispose(): void {
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.releaseAll);
    this.pressed.clear();
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const key = MOVEMENT_KEY_CODES[event.code];
    if (!key || event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) {
      return;
    }
    // Arrow keys would otherwise scroll the page.
    event.preventDefault();
    this.pressed.add(key);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    const key = MOVEMENT_KEY_CODES[event.code];
    if (key) this.pressed.delete(key);
  };

  private readonly releaseAll = (): void => {
    this.pressed.clear();
  };
}
