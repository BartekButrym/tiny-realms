/**
 * Who says a dialogue line. Matches the `speaker` field of the planned AI Game Master
 * response (GAME_DESIGN.md, section 5.4), so static and generated lines share one format.
 */
export type DialogueSpeaker = 'ranger' | 'goblin' | 'narrator';

export type DialogueLine = {
  readonly speaker: DialogueSpeaker;
  readonly text: string;
};

/** A dialogue always has at least one line. */
export type DialogueScript = readonly [DialogueLine, ...DialogueLine[]];

/** An open conversation: who it is with, its lines and the line on screen. */
export type DialogueState<Id extends string = string> = {
  readonly objectId: Id;
  readonly lines: DialogueScript;
  readonly lineIndex: number;
};

export function startDialogue<Id extends string>(
  objectId: Id,
  lines: DialogueScript,
): DialogueState<Id> {
  return { objectId, lines, lineIndex: 0 };
}

export function currentLine(dialogue: DialogueState): DialogueLine {
  const line = dialogue.lines[dialogue.lineIndex];
  if (!line) throw new Error(`Dialogue line ${dialogue.lineIndex} does not exist`);
  return line;
}

export function isLastLine(dialogue: DialogueState): boolean {
  return dialogue.lineIndex >= dialogue.lines.length - 1;
}

/** Moves to the next line, or returns null when the last line has been read. */
export function advanceDialogue<Id extends string>(
  dialogue: DialogueState<Id>,
): DialogueState<Id> | null {
  return isLastLine(dialogue) ? null : { ...dialogue, lineIndex: dialogue.lineIndex + 1 };
}
