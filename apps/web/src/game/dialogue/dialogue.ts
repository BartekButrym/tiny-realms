import type { GameAction } from '@tiny-realms/engine';
import type { GameMasterSpeaker } from '@tiny-realms/shared';
import type { VillagerId } from '../interactables';

/**
 * Who says a dialogue line: the speakers of the AI Game Master (GAME_DESIGN.md, section 5.4),
 * so static and generated lines share one format, and the villagers, Mira and the ghost, who only have static lines.
 */
export type DialogueSpeaker = GameMasterSpeaker | VillagerId | 'mira' | 'ghost';

export type DialogueLine = {
  readonly speaker: DialogueSpeaker;
  readonly text: string;
  /** Written by the AI Game Master (shown with a small mark); static lines leave it out. */
  readonly ai?: true;
};

/** A dialogue always has at least one line. */
export type DialogueScript = readonly [DialogueLine, ...DialogueLine[]];

/**
 * What picking a choice does: ask the engine for an action, end the talk, or (in a Game Master
 * conversation) say the line to the NPC and wait for its answer.
 */
export type ChoiceEffect =
  | { readonly type: 'action'; readonly action: GameAction }
  | { readonly type: 'close' }
  | { readonly type: 'talk'; readonly message: string };

/** A reply the player can pick on the last line of a dialogue. */
export type DialogueChoice = { readonly label: string; readonly effect: ChoiceEffect };

/** An open conversation: who it is with, its lines, the line on screen and the replies. */
export type DialogueState<Id extends string = string> = {
  readonly objectId: Id;
  readonly lines: DialogueScript;
  readonly lineIndex: number;
  /** Shown on the last line; empty means the dialogue simply ends after it. */
  readonly choices: readonly DialogueChoice[];
  /**
   * The last line is a placeholder while the Game Master answers. Reading on to it skips the
   * wait: the static conversation is shown instead.
   */
  readonly waiting?: true;
};

/** Lines as a script; a dialogue cannot be empty. */
export function dialogueScript(lines: readonly DialogueLine[]): DialogueScript {
  const [first, ...rest] = lines;
  if (!first) throw new Error('A dialogue needs at least one line');
  return [first, ...rest];
}

export function startDialogue<Id extends string>(
  objectId: Id,
  lines: DialogueScript,
  choices: readonly DialogueChoice[] = [],
): DialogueState<Id> {
  return { objectId, lines, lineIndex: 0, choices };
}

export function currentLine(dialogue: DialogueState): DialogueLine {
  const line = dialogue.lines[dialogue.lineIndex];
  if (!line) throw new Error(`Dialogue line ${dialogue.lineIndex} does not exist`);
  return line;
}

export function isLastLine(dialogue: DialogueState): boolean {
  return dialogue.lineIndex >= dialogue.lines.length - 1;
}

/** The last line is on screen and the player has to pick a reply. */
export function isAwaitingChoice(dialogue: DialogueState): boolean {
  return isLastLine(dialogue) && dialogue.choices.length > 0;
}

/**
 * Moves to the next line, or returns null when the last line has been read. A dialogue that
 * waits for a choice stays where it is: only a choice moves it on.
 */
export function advanceDialogue<Id extends string>(
  dialogue: DialogueState<Id>,
): DialogueState<Id> | null {
  if (isAwaitingChoice(dialogue)) return dialogue;
  return isLastLine(dialogue) ? null : { ...dialogue, lineIndex: dialogue.lineIndex + 1 };
}
