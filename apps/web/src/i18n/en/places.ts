import type { InteractableId, PromptId } from '../../game/interactables';
import type { RegionId } from '../../game/world/regions';

/** Names of regions, of what can be examined in them, and of the places a quest leads to. */
export const places = {
  regions: {
    forgotten_forest: 'Forgotten Forest',
    birchford: 'Birchford',
    mirror_lake: 'Mirror Lake',
    gloomfen: 'Gloomfen',
    greyridge: 'Greyridge',
  } satisfies Record<RegionId, string>,
  /** The woods between the regions. */
  wilds: 'The wilds',
  /** In the interaction hint and over the words of the narrator. */
  objects: {
    ranger: 'Tarmen the Ranger',
    camp_chest: 'Old chest',
    campfire: 'Campfire',
    goblin: 'Snibrik the Goblin',
    elder: 'Ormuld the Elder',
    innkeeper: 'Belda the Innkeeper',
    blacksmith: 'Brumdar the Blacksmith',
    fisherman: 'Selmik the Fisherman',
    broken_bridge: 'Broken bridge',
    pier_crabs: 'Two crabs',
    island_mushrooms: 'Two poisonous mushrooms',
    fallen_trunk: 'Fallen tree',
    mira_trapped: 'Mira',
    mira: 'Mira',
    fen_ghost: 'Ghost',
    ghost_grave: 'Nameless grave',
    silent_mine: 'Wounded cyclops',
    mine_shaft: 'Old shaft',
    timber_bridge: 'Bundle of timber',
    timber_ruins: 'Bundle of timber',
    timber_road: 'Bundle of timber',
    ghost_medallion: 'Tarnished medallion',
  } satisfies Record<InteractableId, string>,
  /** What E does with it. */
  prompts: {
    talk: 'Talk',
    take: 'Take',
    examine: 'Examine',
    rest: 'Rest',
    approach: 'Approach',
    attack: 'Attack',
  } satisfies Record<PromptId, string>,
  /** Where the journal sends the hero. */
  targets: {
    ranger: 'The ranger at the camp',
    ruins: 'The old ruins',
    elder: 'The village elder',
    bridge: 'The broken bridge',
    fisherman: 'The fisherman at Mirror Lake',
    crates: 'The crates by the pier',
    innkeeper: 'The innkeeper in Birchford',
    island: 'The island in Gloomfen',
    mira: 'Mira at the inn',
    graveyard: 'The graveyard in Gloomfen',
    grave: 'The nameless grave',
    blacksmith: 'The blacksmith in Birchford',
    mine: 'The end of the mine in Greyridge',
  },
};
