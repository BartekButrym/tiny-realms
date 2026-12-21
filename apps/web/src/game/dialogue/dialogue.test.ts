import { describe, expect, it } from 'vitest';
import {
  advanceDialogue,
  currentLine,
  isLastLine,
  startDialogue,
  type DialogueScript,
} from './dialogue';

const SCRIPT: DialogueScript = [
  { speaker: 'ranger', text: 'One' },
  { speaker: 'ranger', text: 'Two' },
  { speaker: 'narrator', text: 'Three' },
];

describe('dialogue flow', () => {
  it('starts at the first line', () => {
    const dialogue = startDialogue('ranger', SCRIPT);
    expect(dialogue.objectId).toBe('ranger');
    expect(currentLine(dialogue).text).toBe('One');
    expect(isLastLine(dialogue)).toBe(false);
  });

  it('goes through the lines in order and ends after the last one', () => {
    let dialogue = advanceDialogue(startDialogue('ranger', SCRIPT));
    expect(dialogue && currentLine(dialogue).text).toBe('Two');
    dialogue = dialogue && advanceDialogue(dialogue);
    expect(dialogue && currentLine(dialogue)).toEqual({ speaker: 'narrator', text: 'Three' });
    expect(dialogue && isLastLine(dialogue)).toBe(true);
    expect(dialogue && advanceDialogue(dialogue)).toBeNull();
  });

  it('ends a one-line dialogue on the first advance', () => {
    const dialogue = startDialogue('camp_chest', [{ speaker: 'narrator', text: 'Only' }]);
    expect(isLastLine(dialogue)).toBe(true);
    expect(advanceDialogue(dialogue)).toBeNull();
  });

  it('does not modify the previous state', () => {
    const first = startDialogue('ranger', SCRIPT);
    advanceDialogue(first);
    expect(first.lineIndex).toBe(0);
  });
});
