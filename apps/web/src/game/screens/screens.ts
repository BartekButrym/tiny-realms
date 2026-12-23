import { FINAL_QUEST, QUESTS, questState, questStatus, type GameState } from '@tiny-realms/engine';
import { questTexts } from '../quests/questTexts';

/**
 * The full-screen moments of the adventure (GDD 12, stage 6): the title before it starts and
 * the summary once the final quest is completed. Pure: what they say is read from the engine state.
 */
export type ScreenId = 'title' | 'ending';

export type ScreenChoice = { readonly label: string; readonly key: string };

export const TITLE_TEXT = {
  title: 'Tiny Realms',
  subtitle: 'Forgotten Forest',
  story: [
    'The ranger lost a family amulet while on patrol. It was last seen near the old ruins.',
    'They say a goblin found the trinket and carried it off to its hideout.',
  ],
  controls: [
    ['W A S D', 'move'],
    ['E', 'talk, attack, continue'],
    ['M', 'open the world map'],
    ['J', 'open the quest journal'],
    ['C', 'open the character panel'],
    ['T', 'talk to a companion'],
    ['H', 'ask a companion to heal you'],
    ['G', 'have a companion guard you in a fight'],
    ['1–4', 'choose a reply or an enemy'],
    ['F', 'flee from a fight'],
    ['Esc', 'close the conversation or a panel'],
  ],
} as const;

export type EndingSummary = {
  readonly title: string;
  readonly lines: readonly string[];
};

/** The summary of the final quest: how it was done, and what the hero ends with. */
export function endingSummary(state: GameState): EndingSummary {
  const { hp, coins } = state.player;
  const { title, approaches, ending } = questTexts(FINAL_QUEST);
  const { approach } = questState(state, FINAL_QUEST);
  const all = Object.keys(QUESTS);
  const done = all.filter((id) => questStatus(state, id) === 'completed');
  const way = approach === null ? undefined : approaches[approach];
  return {
    title: `Quest completed: ${title}`,
    lines: [
      ...(way ? [way] : []),
      ending,
      `Quests completed: ${done.length} of ${all.length}`,
      `Health: ${hp.current}/${hp.max} · Coins: ${coins}`,
    ],
  };
}

/** The title offers to continue when there is a saved adventure. */
export function titleChoices(hasSave: boolean): readonly ScreenChoice[] {
  return hasSave
    ? [
        { label: 'Continue the adventure', key: '1' },
        { label: 'New adventure', key: '2' },
      ]
    : [{ label: 'Start the adventure', key: 'E' }];
}

export const ENDING_CHOICES: readonly ScreenChoice[] = [
  { label: 'Keep exploring', key: '1' },
  { label: 'New adventure', key: '2' },
];
