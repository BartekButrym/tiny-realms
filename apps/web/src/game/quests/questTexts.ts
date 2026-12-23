import type { QuestId, Vec2 } from '@tiny-realms/engine';
import type { Language } from '@tiny-realms/shared';
import type { Texts } from '../../i18n/en';
import { useLanguage } from '../../i18n/language';
import { TEXTS } from '../../i18n/texts';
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
  /** The offer while the giver walks beside the hero. */
  readonly offerBeside?: string;
  readonly started: string;
  readonly ready: string;
  readonly completed: string;
  readonly objectives: Readonly<
    Record<string, { readonly text: string; readonly target: QuestTarget }>
  >;
  /**
   * The ways the journal lists while the quest is active, by approach. `ready`: what to do once the
   * hero carries all that the way needs. A quest without them leaves the ways to the player.
   */
  readonly ways?: Readonly<
    Record<
      string,
      {
        readonly text: string;
        readonly ready?: { readonly text: string; readonly target: QuestTarget };
      }
    >
  >;
  /**
   * The hero's level at which its fight is won three times out of four or more, without help
   * (docs/EXPANSION.md, section 10). Only a word to the player: nothing is locked. Left out for level 1.
   */
  readonly recommendedLevel?: number;
  /** How it was done, by the approach that worked. */
  readonly approaches: Readonly<Record<string, string>>;
  /** What the ending screen says when this is the final quest. */
  readonly ending: string;
};

/** Where the places are that the journal sends the hero to; their names are in `i18n`. */
const POSITIONS = {
  ranger: getInteractable('ranger').position,
  ruins: RUINS_SITE.center,
  elder: getInteractable('elder').position,
  bridge: getInteractable('broken_bridge').position,
  fisherman: getInteractable('fisherman').position,
  crates: getInteractable('pier_crabs').position,
  innkeeper: getInteractable('innkeeper').position,
  island: getInteractable('island_mushrooms').position,
  mira: getInteractable('mira').position,
  graveyard: getInteractable('fen_ghost').position,
  grave: getInteractable('ghost_grave').position,
  blacksmith: getInteractable('blacksmith').position,
  mine: getInteractable('silent_mine').position,
} satisfies Readonly<Record<keyof Texts['places']['targets'], Vec2>>;

const ways = <Id extends string>(words: Readonly<Record<Id, string>>) =>
  Object.fromEntries(Object.entries<string>(words).map(([id, text]) => [id, { text }]));

/** Puts the words of a language together with the places and the levels. */
function build({ quests, places }: Texts): Readonly<Record<QuestId, QuestTexts>> {
  const at = (id: keyof typeof POSITIONS): QuestTarget => ({
    name: places.targets[id],
    position: POSITIONS[id],
  });
  const { lost_amulet, broken_bridge, crab_trouble, lost_healer, fen_lights, silent_mine } = quests;
  return {
    lost_amulet: {
      ...lost_amulet,
      giver: at('ranger'),
      objectives: { amulet: { text: lost_amulet.objectives.amulet, target: at('ruins') } },
    },
    broken_bridge: {
      ...broken_bridge,
      giver: at('elder'),
      objectives: { mend: { text: broken_bridge.objectives.mend, target: at('bridge') } },
      ways: {
        ...ways(broken_bridge.ways),
        bring_timber: {
          text: broken_bridge.ways.bring_timber,
          ready: { text: broken_bridge.waysReady.bring_timber, target: at('elder') },
        },
      },
    },
    crab_trouble: {
      ...crab_trouble,
      recommendedLevel: 2,
      giver: at('fisherman'),
      objectives: { crabs: { text: crab_trouble.objectives.crabs, target: at('crates') } },
      ways: ways(crab_trouble.ways),
    },
    lost_healer: {
      ...lost_healer,
      recommendedLevel: 3,
      giver: at('innkeeper'),
      objectives: { free_mira: { text: lost_healer.objectives.free_mira, target: at('island') } },
      ways: ways(lost_healer.ways),
    },
    fen_lights: {
      ...fen_lights,
      recommendedLevel: 3,
      giver: at('mira'),
      objectives: { lay_ghost: { text: fen_lights.objectives.lay_ghost, target: at('graveyard') } },
      ways: {
        ...ways(fen_lights.ways),
        bury_medallion: {
          text: fen_lights.ways.bury_medallion,
          ready: { text: fen_lights.waysReady.bury_medallion, target: at('grave') },
        },
      },
    },
    silent_mine: {
      ...silent_mine,
      recommendedLevel: 4,
      giver: at('blacksmith'),
      objectives: { free_mine: { text: silent_mine.objectives.free_mine, target: at('mine') } },
      ways: ways(silent_mine.ways),
    },
  };
}

/** Built once: a selector of the store may return a target, which then has to stay the same object. */
const QUEST_TEXTS: Readonly<Record<Language, Readonly<Record<QuestId, QuestTexts>>>> = {
  en: build(TEXTS.en),
  pl: build(TEXTS.pl),
};

export function questTexts(id: QuestId): QuestTexts {
  const quest = QUEST_TEXTS[useLanguage.getState().language][id];
  if (!quest) throw new Error(`Quest "${id}" has no texts`);
  return quest;
}
