import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bindInteractionKeys,
  interactionCommandFromKey,
  releaseClickedButtons,
  type InteractionCommand,
} from './interactionKeys';

describe('interactionCommandFromKey', () => {
  it('maps E to interact, with or without an open dialogue', () => {
    expect(interactionCommandFromKey('KeyE', false)).toBe('interact');
    expect(interactionCommandFromKey('KeyE', true)).toBe('interact');
  });

  it.each(['Enter', 'NumpadEnter'])('maps %s to advance only in a dialogue', (code) => {
    expect(interactionCommandFromKey(code, true)).toBe('advance');
    expect(interactionCommandFromKey(code, false)).toBeNull();
  });

  it('maps Space to advance in a dialogue and to a jump outside it', () => {
    expect(interactionCommandFromKey('Space', true)).toBe('advance');
    expect(interactionCommandFromKey('Space', false)).toBe('jump');
  });

  it('maps Escape to close only in a dialogue', () => {
    expect(interactionCommandFromKey('Escape', true)).toBe('close');
    expect(interactionCommandFromKey('Escape', false)).toBeNull();
  });

  it('maps the number keys to replies only in a dialogue', () => {
    expect(interactionCommandFromKey('Digit1', true)).toEqual({ choose: 0 });
    expect(interactionCommandFromKey('Numpad3', true)).toEqual({ choose: 2 });
    expect(interactionCommandFromKey('Digit1', false)).toBeNull();
    expect(interactionCommandFromKey('Digit0', true)).toBeNull();
  });

  it('maps M to the world map', () => {
    expect(interactionCommandFromKey('KeyM', false)).toBe('map');
    expect(interactionCommandFromKey('KeyM', true)).toBe('map');
  });

  it('maps J to the quest journal', () => {
    expect(interactionCommandFromKey('KeyJ', false)).toBe('journal');
    expect(interactionCommandFromKey('KeyJ', true)).toBe('journal');
  });

  it('maps the key of the question mark to the controls, whatever is open', () => {
    expect(interactionCommandFromKey('Slash', false)).toBe('help');
    expect(interactionCommandFromKey('Slash', true)).toBe('help');
  });

  it('maps T to a talk with the companion, only while nothing is open', () => {
    expect(interactionCommandFromKey('KeyT', false)).toBe('talk_companion');
    expect(interactionCommandFromKey('KeyT', true)).toBeNull();
  });

  it('maps G to standing guard, only while something is open', () => {
    expect(interactionCommandFromKey('KeyG', true)).toBe('guard');
    expect(interactionCommandFromKey('KeyG', false)).toBeNull();
  });

  it('maps H to healing', () => {
    expect(interactionCommandFromKey('KeyH', false)).toBe('heal');
  });

  it('maps F to an escape, only while something is open', () => {
    expect(interactionCommandFromKey('KeyF', true)).toBe('flee');
    expect(interactionCommandFromKey('KeyF', false)).toBeNull();
  });

  it('maps C to the character panel', () => {
    expect(interactionCommandFromKey('KeyC', false)).toBe('character');
    expect(interactionCommandFromKey('KeyC', true)).toBe('character');
  });

  it('ignores movement and other keys', () => {
    expect(interactionCommandFromKey('KeyW', true)).toBeNull();
    expect(interactionCommandFromKey('KeyQ', false)).toBeNull();
  });
});

describe('bindInteractionKeys', () => {
  let unbind: (() => void) | undefined;
  afterEach(() => {
    unbind?.();
    document.body.innerHTML = '';
  });

  function bind(dialogueOpen: boolean) {
    const onCommand = vi.fn<(command: InteractionCommand) => void>();
    unbind = bindInteractionKeys(window, () => dialogueOpen, onCommand);
    return onCommand;
  }

  const press = (code: string, init: KeyboardEventInit = {}, target: EventTarget = window) => {
    const event = new KeyboardEvent('keydown', { code, cancelable: true, bubbles: true, ...init });
    target.dispatchEvent(event);
    return event;
  };

  it('sends commands and prevents the default action of handled keys', () => {
    const onCommand = bind(true);
    expect(press('KeyE').defaultPrevented).toBe(true);
    expect(press('Space').defaultPrevented).toBe(true);
    press('Escape');
    expect(onCommand.mock.calls).toEqual([['interact'], ['advance'], ['close']]);
  });

  it('leaves unhandled keys alone', () => {
    const onCommand = bind(false);
    expect(press('Enter').defaultPrevented).toBe(false);
    expect(onCommand).not.toHaveBeenCalled();
  });

  it('ignores auto-repeat and modifier shortcuts', () => {
    const onCommand = bind(false);
    press('KeyE', { repeat: true });
    press('KeyE', { ctrlKey: true });
    expect(onCommand).not.toHaveBeenCalled();
  });

  it('lets a focused button handle Space and Enter itself', () => {
    const onCommand = bind(true);
    const button = document.body.appendChild(document.createElement('button'));
    expect(press('Enter', {}, button).defaultPrevented).toBe(false);
    press('KeyE', {}, button);
    expect(onCommand.mock.calls).toEqual([['interact']]);
  });

  it('ignores keys typed into text fields', () => {
    const onCommand = bind(false);
    const input = document.body.appendChild(document.createElement('input'));
    press('KeyE', {}, input);
    expect(onCommand).not.toHaveBeenCalled();
  });

  it('stops listening after unbinding', () => {
    const onCommand = bind(false);
    unbind?.();
    press('KeyE');
    expect(onCommand).not.toHaveBeenCalled();
  });
});

describe('releaseClickedButtons', () => {
  let release: (() => void) | undefined;
  afterEach(() => {
    release?.();
    document.body.innerHTML = '';
  });

  it.each([
    ['mouse', 1, false],
    ['keyboard', 0, true],
  ] as const)('after a click with the %s', (_, detail, keepsFocus) => {
    release = releaseClickedButtons(window);
    const button = document.body.appendChild(document.createElement('button'));
    button.focus();
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
    expect(document.activeElement === button).toBe(keepsFocus);
  });
});
