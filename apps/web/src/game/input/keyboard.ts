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
 * triggers React renders. Of two opposite keys the one pressed last wins, so the hero turns
 * around at once even if the other key is still down. Keys are released when the window loses
 * focus or a context menu opens, so the hero does not keep walking after Alt+Tab.
 */
export class KeyboardMovementInput {
  /** Codes of the held keys, in the order they were pressed. */
  private readonly pressed = new Set<string>();
  private readonly target: Window;

  constructor(target: Window = window) {
    this.target = target;
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.releaseAll);
    target.addEventListener('contextmenu', this.releaseAll);
  }

  keys(): MovementKeys {
    let vertical: 'up' | 'down' | null = null;
    let horizontal: 'left' | 'right' | null = null;
    let sprint = false;
    for (const code of this.pressed) {
      const key = MOVEMENT_KEY_CODES[code];
      if (key === 'up' || key === 'down') vertical = key;
      else if (key === 'left' || key === 'right') horizontal = key;
      else if (key === 'sprint') sprint = true;
    }
    return {
      up: vertical === 'up',
      down: vertical === 'down',
      left: horizontal === 'left',
      right: horizontal === 'right',
      sprint,
    };
  }

  dispose(): void {
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.releaseAll);
    this.target.removeEventListener('contextmenu', this.releaseAll);
    this.pressed.clear();
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const key = MOVEMENT_KEY_CODES[event.code];
    if (!key || event.ctrlKey || event.metaKey || event.altKey || isTypingTarget(event.target)) {
      return;
    }
    // Arrow keys would otherwise scroll the page.
    event.preventDefault();
    // A new press goes to the end of the order; auto-repeat of a held key does not.
    if (!event.repeat) this.pressed.delete(event.code);
    this.pressed.add(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.pressed.delete(event.code);
  };

  private readonly releaseAll = (): void => {
    this.pressed.clear();
  };
}
