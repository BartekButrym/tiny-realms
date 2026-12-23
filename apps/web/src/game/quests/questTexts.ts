import { BRIDGE_COINS, BRIDGE_TIMBER, type QuestId, type Vec2 } from '@tiny-realms/engine';
import { RUINS_SITE } from '../../scene/forest/layout';
import { getInteractable } from '../interactables';
import { coinsLabel } from '../text/labels';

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

const ELDER: QuestTarget = {
  name: 'The village elder',
  position: getInteractable('elder').position,
};

const ISLAND_TARGET: QuestTarget = {
  name: 'The island in Gloomfen',
  position: getInteractable('island_mushrooms').position,
};
const GRAVEYARD_TARGET: QuestTarget = {
  name: 'The graveyard in Gloomfen',
  position: getInteractable('fen_ghost').position,
};
const GRAVE_TARGET: QuestTarget = {
  name: 'The nameless grave',
  position: getInteractable('ghost_grave').position,
};
const MINE_TARGET: QuestTarget = {
  name: 'The end of the mine in Greyridge',
  position: getInteractable('silent_mine').position,
};
const CRATES: QuestTarget = {
  name: 'The crates by the pier',
  position: getInteractable('pier_crabs').position,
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
  broken_bridge: {
    title: 'The Broken Bridge',
    giver: ELDER,
    offer: 'Talk to the village elder about the bridge.',
    started: 'Find a way to mend the bridge to Greyridge.',
    ready: 'Tell the village elder that the bridge can be opened.',
    completed: 'Completed: the way to Greyridge is open.',
    objectives: {
      mend: {
        text: 'Find a way to mend the bridge to Greyridge.',
        target: { name: 'The broken bridge', position: getInteractable('broken_bridge').position },
      },
    },
    ways: {
      bring_timber: {
        text: `Bring the elder ${BRIDGE_TIMBER} bundles of timber. They lie by the road from the camp to Birchford, west of the old ruins and near the bridge.`,
        ready: { text: 'Bring the timber to the village elder.', target: ELDER },
      },
      pay_masons: { text: `Give the elder ${coinsLabel(BRIDGE_COINS)} for the masons.` },
      lift_stones: { text: 'Lift the fallen stones back into place at the bridge.' },
    },
    approaches: {
      bring_timber: 'You gathered the lost timber, and the masons built a new frame from it.',
      pay_masons: 'You paid the masons, and they did the rest.',
      lift_stones: 'You lifted the fallen stones back into place with your own hands.',
    },
    ending: 'Carts and travellers cross the river to Greyridge again.',
  },
  crab_trouble: {
    title: 'Crab Trouble',
    recommendedLevel: 2,
    giver: {
      name: 'The fisherman at Mirror Lake',
      position: getInteractable('fisherman').position,
    },
    offer: 'Talk to the fisherman on the pier of Mirror Lake.',
    started: "Get the crabs away from the fisherman's crates.",
    ready: 'Tell the fisherman that the crabs are gone.',
    completed: 'Completed: the fisherman has his bait and his peace.',
    objectives: {
      crabs: { text: "Get the crabs away from the fisherman's crates.", target: CRATES },
    },
    ways: {
      lure_crabs: { text: 'Lure the crabs back into the lake with bait.' },
      fight_crabs: { text: 'Fight the two crabs.' },
    },
    approaches: {
      lure_crabs: 'You led the crabs back into the lake with their favourite bait.',
      fight_crabs: 'You beat the crabs in a fight on the shore.',
    },
    ending: 'The fish bite again at Mirror Lake.',
  },
  lost_healer: {
    title: 'The Lost Healer',
    recommendedLevel: 3,
    giver: { name: 'The innkeeper in Birchford', position: getInteractable('innkeeper').position },
    offer: 'Talk to the innkeeper in Birchford.',
    started: 'Find Mira on the small island in the south of Gloomfen.',
    ready: 'Tell the innkeeper that Mira is safe.',
    completed: 'Completed: Mira is back at the inn.',
    objectives: {
      free_mira: {
        text: 'Get Mira off the small island in the south of Gloomfen.',
        target: ISLAND_TARGET,
      },
    },
    ways: {
      sneak_past: { text: 'Sneak past the mushrooms on the way to the island.' },
      heave_trunk: {
        text: 'Heave up the fallen tree and shake the mushrooms off. Its crown lies on the bank behind the pool.',
      },
      fight_mushrooms: { text: 'Fight the two poisonous mushrooms.' },
    },
    approaches: {
      sneak_past: "You slipped past the mushrooms, and the smoke of Mira's herbs drove them away.",
      heave_trunk: 'You let the fallen tree crash down, and the mushrooms fled into the pool.',
      fight_mushrooms: 'You beat the mushrooms that kept Mira on her island.',
    },
    ending: 'Mira is back at the inn, and Birchford has its healer again.',
  },
  fen_lights: {
    title: 'Lights over the Fen',
    recommendedLevel: 3,
    giver: { name: 'Mira at the inn', position: getInteractable('mira').position },
    offer: 'Talk to Mira at the inn in Birchford.',
    offerBeside: 'Talk to Mira, who is with you.',
    started: 'Find out who haunts the graveyard in Gloomfen.',
    ready: 'Tell Mira that the ghost is gone.',
    completed: 'Completed: the fen is dark and quiet at night.',
    objectives: {
      lay_ghost: { text: 'Bring peace to the graveyard in Gloomfen.', target: GRAVEYARD_TARGET },
    },
    ways: {
      comfort_ghost: { text: 'Talk to the ghost and comfort it.' },
      bury_medallion: {
        text: 'Bury the lost medallion of the ghost in its grave. It was lost south of the graveyard, where the long pool ends.',
        ready: {
          text: 'Bury the medallion in the grave by the broken wall of the graveyard.',
          target: GRAVE_TARGET,
        },
      },
      fight_ghost: { text: 'Fight the ghost.' },
    },
    approaches: {
      comfort_ghost: 'You listened to the ghost, and it found its way to rest.',
      bury_medallion: 'You found the medallion and gave it back to the grave it belongs to.',
      fight_ghost: 'You drove the ghost out of the graveyard by force.',
    },
    ending: 'No lights wander over Gloomfen at night any more.',
  },
  silent_mine: {
    title: 'The Silent Mine',
    recommendedLevel: 5,
    giver: {
      name: 'The blacksmith in Birchford',
      position: getInteractable('blacksmith').position,
    },
    offer: 'Talk to the blacksmith in Birchford.',
    started: 'Find out why the mine in Greyridge has gone silent.',
    ready: 'Tell the blacksmith that the mine is free.',
    completed: 'Completed: the hammers ring in Greyridge again.',
    objectives: {
      free_mine: { text: 'Get the monsters out of the mine in Greyridge.', target: MINE_TARGET },
    },
    ways: {
      collapse_shaft: {
        text: 'Steal past the cyclops and bring down the old shaft behind it, to scare the monsters off.',
      },
      treat_wound: { text: 'Take Mira along, and let her treat the wound of the cyclops.' },
      fight_cyclops: { text: 'Fight the wounded cyclops and its two skulls.' },
    },
    approaches: {
      collapse_shaft:
        'You brought down the old shaft, and the monsters fled into the deep before it shut.',
      treat_wound:
        'Mira treated the wound of the cyclops, and it went back into the deep in peace.',
      fight_cyclops: 'You beat the cyclops and its skulls at the end of the mine.',
    },
    ending: 'The hammers ring in Greyridge again, and the forge of Birchford burns day and night.',
  },
};

export function questTexts(id: QuestId): QuestTexts {
  const texts = QUEST_TEXTS[id];
  if (!texts) throw new Error(`Quest "${id}" has no texts`);
  return texts;
}
