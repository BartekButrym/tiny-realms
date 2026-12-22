import type { QuestId, Vec2 } from '@tiny-realms/engine';
import { RUINS_SITE } from '../../scene/forest/layout';
import { getInteractable } from '../interactables';

/** Somewhere to go for a quest: named in the journal, marked on the world map. */
export type QuestTarget = { readonly name: string; readonly position: Vec2 };

/**
 * What the player reads about a quest. The rules are in the engine (`quest/definitions`); a test
 * checks that every objective and approach there has its text here.
 */
export type QuestTexts = {
  readonly title: string;
  readonly giver: QuestTarget;
  /** What to do next: before the quest is accepted, once it is, and with everything done. */
  readonly offer: string;
  readonly started: string;
  readonly ready: string;
  readonly completed: string;
  readonly objectives: Readonly<
    Record<string, { readonly text: string; readonly target: QuestTarget }>
  >;
  /** How it was done, by the approach that worked. */
  readonly approaches: Readonly<Record<string, string>>;
  /** What the ending screen says when this is the final quest. */
  readonly ending: string;
};

const QUEST_TEXTS: Readonly<Record<QuestId, QuestTexts>> = {
  lost_amulet: {
    title: 'The Lost Amulet',
    giver: { name: 'The ranger at the camp', position: getInteractable('ranger').position },
    offer: 'Talk to the ranger at the camp.',
    started: "Find the ranger's amulet in the old ruins.",
    ready: 'Bring the amulet back to the ranger.',
    completed: 'Completed: the ranger has the amulet back.',
    objectives: {
      amulet: {
        text: "Find the ranger's amulet in the old ruins.",
        target: { name: 'The old ruins', position: RUINS_SITE.center },
      },
    },
    approaches: {
      persuade_goblin: 'Your words won the goblin over: it handed the amulet back willingly.',
      steal_amulet: "The amulet vanished from the goblin's hideout before it noticed.",
      fight_goblin: 'The goblin fell in battle, and the amulet is back in good hands.',
    },
    ending: 'The ranger has the family heirloom back, and the Forgotten Forest is peaceful again.',
  },
};

export function questTexts(id: QuestId): QuestTexts {
  const texts = QUEST_TEXTS[id];
  if (!texts) throw new Error(`Quest "${id}" has no texts`);
  return texts;
}
