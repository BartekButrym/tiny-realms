import type { DialogueSpeaker } from './dialogue';

/** Display names of speaking characters; narrator lines are titled with the object's name. */
export const SPEAKER_NAMES: Readonly<Record<Exclude<DialogueSpeaker, 'narrator'>, string>> = {
  ranger: 'Leśniczy',
  goblin: 'Goblin',
};
