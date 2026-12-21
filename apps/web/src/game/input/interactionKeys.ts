import { isTypingTarget } from './keyboard';

/**
 * What a key press asks the game to do with interactions and dialogue. `{ choose: i }` picks
 * the reply with index i (keys 1–9).
 */
export type InteractionCommand = 'interact' | 'advance' | 'close' | { readonly choose: number };

const CHOICE_KEY = /^(?:Digit|Numpad)([1-9])$/;

/**
 * Maps a key code to an interaction command. E interacts with the nearest object, or moves
 * an open dialogue forward. Space and Enter also move a dialogue forward, Escape closes it,
 * and the number keys pick a reply.
 */
export function interactionCommandFromKey(
  code: string,
  dialogueOpen: boolean,
): InteractionCommand | null {
  switch (code) {
    case 'KeyE':
      return 'interact';
    case 'Space':
    case 'Enter':
    case 'NumpadEnter':
      return dialogueOpen ? 'advance' : null;
    case 'Escape':
      return dialogueOpen ? 'close' : null;
    default: {
      const digit = CHOICE_KEY.exec(code)?.[1];
      return dialogueOpen && digit !== undefined ? { choose: Number(digit) - 1 } : null;
    }
  }
}

/** Keys that also activate a focused button; the button's own click handles them. */
const BUTTON_ACTIVATION_CODES = new Set(['Space', 'Enter', 'NumpadEnter']);

/**
 * Listens for interaction keys on `target` and passes each command to `onCommand`. Held keys
 * (auto-repeat) are ignored, so holding E does not skip through a dialogue.
 *
 * @returns a function that removes the listener.
 */
export function bindInteractionKeys(
  target: Window,
  isDialogueOpen: () => boolean,
  onCommand: (command: InteractionCommand) => void,
): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (isTypingTarget(event.target)) return;
    if (event.target instanceof HTMLButtonElement && BUTTON_ACTIVATION_CODES.has(event.code)) {
      return;
    }
    const command = interactionCommandFromKey(event.code, isDialogueOpen());
    if (!command) return;
    // Space would otherwise scroll the page.
    event.preventDefault();
    onCommand(command);
  };
  target.addEventListener('keydown', onKeyDown);
  return () => target.removeEventListener('keydown', onKeyDown);
}
