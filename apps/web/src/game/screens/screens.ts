import { FINAL_QUEST, QUESTS, questState, questStatus, type GameState } from '@tiny-realms/engine';
import { questTexts } from '../quests/questTexts';
import { texts } from '../../i18n/texts';
import { textFor } from '../../i18n/script';
import { healthLabel } from '../text/labels';

/**
 * The full-screen moments of the adventure (GDD 12, stage 6): the title before it starts and
 * the summary once the final quest is completed. Pure: what they say is read from the engine state.
 */
export type ScreenId = 'title' | 'ending';

export type ScreenChoice = { readonly label: string; readonly key: string };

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
  const way = textFor(approaches, approach);
  const words = texts().ui.ending;
  return {
    title: words.title(title),
    lines: [
      ...(way ? [way] : []),
      ending,
      words.quests(done.length, all.length),
      `${healthLabel(hp)} · ${words.coins}: ${coins}`,
    ],
  };
}

/** The title offers to continue when there is a saved adventure. */
export function titleChoices(hasSave: boolean): readonly ScreenChoice[] {
  const words = texts().ui.title;
  return hasSave
    ? [
        { label: words.continue, key: '1' },
        { label: words.new, key: '2' },
      ]
    : [{ label: words.start, key: 'E' }];
}

export function endingChoices(): readonly ScreenChoice[] {
  const words = texts().ui.ending;
  return [
    { label: words.explore, key: '1' },
    { label: words.new, key: '2' },
  ];
}
