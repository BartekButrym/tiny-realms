import type { DialogueSpeaker } from './dialogue';

/** Display names of speaking characters; narrator lines are titled with the object's name. */
export const SPEAKER_NAMES: Readonly<Record<Exclude<DialogueSpeaker, 'narrator'>, string>> = {
  ranger: 'Ranger',
  goblin: 'Goblin',
  elder: 'Village elder',
  innkeeper: 'Innkeeper',
  blacksmith: 'Blacksmith',
  fisherman: 'Fisherman',
  mira: 'Mira',
  ghost: 'Ghost',
};
