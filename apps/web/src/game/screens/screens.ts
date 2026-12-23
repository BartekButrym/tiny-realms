import { FINAL_QUEST, QUESTS, questState, questStatus, type GameState } from '@tiny-realms/engine';
import { questTexts } from '../quests/questTexts';
import { FIRST_CONTROLS } from './controls';

/**
 * The full-screen moments of the adventure (GDD 12, stage 6): the title before it starts and
 * the summary once the final quest is completed. Pure: what they say is read from the engine state.
 */
export type ScreenId = 'title' | 'ending';

export type ScreenChoice = { readonly label: string; readonly key: string };

export const TITLE_TEXT = {
  title: 'Tiny Realms',
  subtitle: 'A small adventure in five lands',
  story: [
    'You reach a camp in the Forgotten Forest with a sword and an empty purse. The ranger by the fire has lost a family amulet near the old ruins.',
    'Beyond the trees lie a village, a lake, a swamp and the mountains, and people there need help too.',
    'Talk, sneak or fight your way through. The dice have the last word.',
  ],
  controls: FIRST_CONTROLS,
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
