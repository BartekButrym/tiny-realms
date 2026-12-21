import type { GameState } from '@tiny-realms/engine';

/**
 * The full-screen moments of the adventure (GDD 12, stage 6): the title before it starts and
 * the summary once the quest is completed. Pure: what they say is read from the engine state.
 */
export type ScreenId = 'title' | 'ending';

export type ScreenChoice = { readonly label: string; readonly key: string };

export const TITLE_TEXT = {
  title: 'Tiny Realms',
  subtitle: 'Forgotten Forest',
  story: [
    'Leśniczy zgubił rodzinny amulet podczas patrolu. Ostatni raz widziano go w pobliżu starych ruin.',
    'Podobno goblin znalazł błyskotkę i zabrał ją do swojej kryjówki.',
  ],
  controls: [
    ['W A S D', 'ruch'],
    ['E', 'rozmowa, dalej'],
    ['1–4', 'wybór odpowiedzi'],
    ['Esc', 'zamknięcie rozmowy'],
  ],
} as const;

/** How the amulet came back, told from the goblin's fate. */
export type AmuletWay = 'persuasion' | 'theft' | 'combat';

export function amuletWay(state: GameState): AmuletWay {
  if (!state.goblin.alive) return 'combat';
  if (state.goblin.disposition === 'friendly') return 'persuasion';
  return 'theft';
}

const AMULET_WAY_TEXT: Readonly<Record<AmuletWay, string>> = {
  persuasion: 'Twoje słowa przekonały goblina: oddał amulet po dobroci.',
  theft: 'Amulet zniknął z kryjówki goblina, zanim ten się zorientował.',
  combat: 'Goblin poległ w walce, a amulet wrócił w dobre ręce.',
};

export type EndingSummary = {
  readonly title: string;
  readonly lines: readonly string[];
};

/** The quest-complete summary: how the amulet was won back, and what the hero ends with. */
export function endingSummary(state: GameState): EndingSummary {
  const { hp, coins } = state.player;
  return {
    title: 'Quest ukończony: Zaginiony amulet',
    lines: [
      AMULET_WAY_TEXT[amuletWay(state)],
      'Leśniczy odzyskał rodzinną pamiątkę, a Forgotten Forest znów jest spokojny.',
      `Zdrowie: ${hp.current}/${hp.max} · Monety: ${coins}`,
    ],
  };
}

/** The title offers to continue when there is a saved adventure. */
export function titleChoices(hasSave: boolean): readonly ScreenChoice[] {
  return hasSave
    ? [
        { label: 'Kontynuuj przygodę', key: '1' },
        { label: 'Nowa przygoda', key: '2' },
      ]
    : [{ label: 'Rozpocznij przygodę', key: 'E' }];
}

export const ENDING_CHOICES: readonly ScreenChoice[] = [
  { label: 'Zostań w lesie', key: '1' },
  { label: 'Nowa przygoda', key: '2' },
];
