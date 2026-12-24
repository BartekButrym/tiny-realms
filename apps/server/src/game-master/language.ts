import type {
  GameMasterItemId,
  GameMasterNpcId,
  GameMasterQuestId,
  GameMasterRegionId,
  Language,
} from '@tiny-realms/shared';
import { ITEM_TEXTS, QUEST_TEXTS } from './world';

/**
 * What the model has to know to write in another language than that of its instructions. The prompts
 * stay in English, with one set of facts; a turn in Polish gets the rules below and the names as the
 * player knows them. `tests/integration/contract.test.ts` compares the names with those of the game.
 */

export const POLISH_REGIONS: Readonly<Record<GameMasterRegionId, string>> = {
  forgotten_forest: 'Zapomniany Las',
  birchford: 'Brzozowy Bród',
  mirror_lake: 'Lustrzane Jezioro',
  gloomfen: 'Mroczne Bagna',
  greyridge: 'Szara Grań',
};

const ENGLISH_REGIONS: Readonly<Record<GameMasterRegionId, string>> = {
  forgotten_forest: 'Forgotten Forest',
  birchford: 'Birchford',
  mirror_lake: 'Mirror Lake',
  gloomfen: 'Gloomfen',
  greyridge: 'Greyridge',
};

/** The names of the characters, and the gender in which they speak of themselves. */
export const POLISH_NPCS: Readonly<
  Record<GameMasterNpcId, { readonly name: string; readonly gender: 'masculine' | 'feminine' }>
> = {
  ranger: { name: 'Strażnik Tarmen', gender: 'masculine' },
  goblin: { name: 'Goblin Snibrik', gender: 'masculine' },
  elder: { name: 'Starosta Ormuld', gender: 'masculine' },
  innkeeper: { name: 'Karczmarka Belda', gender: 'feminine' },
  blacksmith: { name: 'Kowal Brumdar', gender: 'masculine' },
  fisherman: { name: 'Rybak Selmik', gender: 'masculine' },
  ghost: { name: 'Duch', gender: 'masculine' },
  mira: { name: 'Mira', gender: 'feminine' },
};

export const POLISH_QUESTS: Readonly<Record<GameMasterQuestId, string>> = {
  lost_amulet: 'Zaginiony amulet',
  broken_bridge: 'Zawalony most',
  crab_trouble: 'Kłopoty z krabami',
  lost_healer: 'Zaginiona uzdrowicielka',
  fen_lights: 'Światła nad bagnami',
  silent_mine: 'Cicha kopalnia',
};

export const POLISH_ITEMS: Readonly<Record<GameMasterItemId, string>> = {
  ranger_amulet: 'amulet strażnika',
  health_potion: 'mikstura lecznicza',
  herbs: 'zioła',
  timber: 'wiązka drewna',
  medallion: 'zmatowiały medalion',
};

const PLACES = (Object.keys(POLISH_REGIONS) as GameMasterRegionId[])
  .map((id) => `${ENGLISH_REGIONS[id]} = ${POLISH_REGIONS[id]}`)
  .join(', ');

const FEMININE = '"byłam", "widziałam"';
const MASCULINE = '"byłem", "widziałem"';

/** The rules for writing in a language, at the end of the system prompt; none for English. */
export function languageRules(npcId: GameMasterNpcId, language: Language): string[] {
  if (language === 'en') return [];
  const { name, gender } = POLISH_NPCS[npcId];
  return [
    `Language
- These instructions and the facts are in English, but every word the player reads must be natural, correct Polish. Only speaker, emotion and action stay exactly as given.
- Address the hero as "ty". Polish past tense and adjectives show a gender: never use them for the hero, neither when speaking to them nor in their own replies. Not "zrobiłeś", "zrobiłaś", "jesteś gotowy", "znalazłem"; instead "udało ci się", "masz to za sobą", "to moja sprawka", or the present and future tense. Never "wędrowcze", "przyjacielu", "panie" or "pani".
- The character is called "${name}" and speaks of itself in the ${gender} (${gender === 'feminine' ? FEMININE : MASCULINE}).
- Names, to be declined as Polish needs: ${PLACES}; the ranger = strażnik lasu, the village elder = starosta, the innkeeper = karczmarka, the blacksmith = kowal, the fisherman = rybak; names of people stay, with Polish endings; coins = monety, HP = PW.`,
  ];
}

/**
 * The names the facts of a turn mention, as the player knows them. Only those: a name on its own would
 * already tell of a quest the hero has not heard of.
 */
export function polishNames(
  quests: readonly GameMasterQuestId[],
  items: readonly GameMasterItemId[],
  language: Language,
): string[] {
  const names = [
    ...[...new Set(quests)].map((id) => `"${QUEST_TEXTS[id].title}" = "${POLISH_QUESTS[id]}"`),
    ...items.map((id) => `${ITEM_TEXTS[id]} = ${POLISH_ITEMS[id]}`),
  ];
  return language === 'en' || names.length === 0 ? [] : [`In Polish: ${names.join('; ')}.`];
}
