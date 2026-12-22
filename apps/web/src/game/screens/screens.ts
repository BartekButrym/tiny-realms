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
    'The ranger lost a family amulet while on patrol. It was last seen near the old ruins.',
    'They say a goblin found the trinket and carried it off to its hideout.',
  ],
  controls: [
    ['W A S D', 'move'],
    ['E', 'talk, continue'],
    ['M', 'open the world map'],
    ['1–4', 'choose a reply'],
    ['Esc', 'close the conversation or the map'],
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
  persuasion: 'Your words won the goblin over: it handed the amulet back willingly.',
  theft: "The amulet vanished from the goblin's hideout before it noticed.",
  combat: 'The goblin fell in battle, and the amulet is back in good hands.',
};

export type EndingSummary = {
  readonly title: string;
  readonly lines: readonly string[];
};

/** The quest-complete summary: how the amulet was won back, and what the hero ends with. */
export function endingSummary(state: GameState): EndingSummary {
  const { hp, coins } = state.player;
  return {
    title: 'Quest completed: The Lost Amulet',
    lines: [
      AMULET_WAY_TEXT[amuletWay(state)],
      'The ranger has the family heirloom back, and the Forgotten Forest is peaceful again.',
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
  { label: 'Stay in the forest', key: '1' },
  { label: 'New adventure', key: '2' },
];
