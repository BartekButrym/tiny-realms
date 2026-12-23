import { BRIDGE_COINS, BRIDGE_TIMBER } from '@tiny-realms/engine';
import { labels } from './labels';

/**
 * What the player reads about the quests. `offer`, `started` and `ready` say what to do next: before the
 * quest is accepted, once it is, and with everything done. `ways` are listed in the journal, and
 * `waysReady` take their place once the hero carries all that the way needs. `approaches` say how it was
 * done, and `ending` is for the ending screen.
 */
export const quests = {
  lost_amulet: {
    title: 'The Lost Amulet',
    offer: 'Talk to the ranger at the camp.',
    started: "Find the ranger's amulet in the old ruins.",
    ready: 'Bring the amulet back to the ranger.',
    completed: 'Completed: the ranger has the amulet back.',
    objectives: { amulet: "Find the ranger's amulet in the old ruins." },
    approaches: {
      persuade_goblin: 'Your words won the goblin over: it handed the amulet back willingly.',
      steal_amulet: "The amulet vanished from the goblin's hideout before it noticed.",
      fight_goblin: 'The goblin fell in battle, and the amulet is back in good hands.',
    },
    ending: 'The ranger has the family heirloom back, and the Forgotten Forest is peaceful again.',
  },
  broken_bridge: {
    title: 'The Broken Bridge',
    offer: 'Talk to the village elder about the bridge.',
    started: 'Find a way to mend the bridge to Greyridge.',
    ready: 'Tell the village elder that the bridge can be opened.',
    completed: 'Completed: the way to Greyridge is open.',
    objectives: { mend: 'Find a way to mend the bridge to Greyridge.' },
    ways: {
      bring_timber: `Bring the elder ${BRIDGE_TIMBER} bundles of timber. They lie by the road from the camp to Birchford, west of the old ruins and near the bridge.`,
      pay_masons: `Give the elder ${labels.coins(BRIDGE_COINS)} for the masons.`,
      lift_stones: 'Lift the fallen stones back into place at the bridge.',
    },
    waysReady: { bring_timber: 'Bring the timber to the village elder.' },
    approaches: {
      bring_timber: 'You gathered the lost timber, and the masons built a new frame from it.',
      pay_masons: 'You paid the masons, and they did the rest.',
      lift_stones: 'You lifted the fallen stones back into place with your own hands.',
    },
    ending: 'Carts and travellers cross the river to Greyridge again.',
  },
  crab_trouble: {
    title: 'Crab Trouble',
    offer: 'Talk to the fisherman on the pier of Mirror Lake.',
    started: "Get the crabs away from the fisherman's crates.",
    ready: 'Tell the fisherman that the crabs are gone.',
    completed: 'Completed: the fisherman has his bait and his peace.',
    objectives: { crabs: "Get the crabs away from the fisherman's crates." },
    ways: {
      lure_crabs: 'Lure the crabs back into the lake with bait.',
      fight_crabs: 'Fight the two crabs.',
    },
    approaches: {
      lure_crabs: 'You led the crabs back into the lake with their favourite bait.',
      fight_crabs: 'You beat the crabs in a fight on the shore.',
    },
    ending: 'The fish bite again at Mirror Lake.',
  },
  lost_healer: {
    title: 'The Lost Healer',
    offer: 'Talk to the innkeeper in Birchford.',
    started: 'Find Mira on the small island in the south of Gloomfen.',
    ready: 'Tell the innkeeper that Mira is safe.',
    completed: 'Completed: Mira is back at the inn.',
    objectives: { free_mira: 'Get Mira off the small island in the south of Gloomfen.' },
    ways: {
      sneak_past: 'Sneak past the mushrooms on the way to the island.',
      heave_trunk:
        'Heave up the fallen tree and shake the mushrooms off. Its crown lies on the bank behind the pool.',
      fight_mushrooms: 'Fight the two poisonous mushrooms.',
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
    offer: 'Talk to Mira at the inn in Birchford.',
    /** While the giver walks beside the hero. */
    offerBeside: 'Talk to Mira, who is with you.',
    started: 'Find out who haunts the graveyard in Gloomfen.',
    ready: 'Tell Mira that the ghost is gone.',
    completed: 'Completed: the fen is dark and quiet at night.',
    objectives: { lay_ghost: 'Bring peace to the graveyard in Gloomfen.' },
    ways: {
      comfort_ghost: 'Talk to the ghost and comfort it.',
      bury_medallion:
        'Bury the lost medallion of the ghost in its grave. It was lost south of the graveyard, where the long pool ends.',
      fight_ghost: 'Fight the ghost.',
    },
    waysReady: {
      bury_medallion: 'Bury the medallion in the grave by the broken wall of the graveyard.',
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
    offer: 'Talk to the blacksmith in Birchford.',
    started: 'Find out why the mine in Greyridge has gone silent.',
    ready: 'Tell the blacksmith that the mine is free.',
    completed: 'Completed: the hammers ring in Greyridge again.',
    objectives: { free_mine: 'Get the monsters out of the mine in Greyridge.' },
    ways: {
      collapse_shaft:
        'Steal past the cyclops and bring down the old shaft behind it, to scare the monsters off.',
      treat_wound: 'Take Mira along, and let her treat the wound of the cyclops.',
      fight_cyclops: 'Fight the wounded cyclops and its two skulls.',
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
