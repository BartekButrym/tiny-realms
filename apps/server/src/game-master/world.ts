import type {
  GameMasterApproachId,
  GameMasterEncounterId,
  GameMasterEngineAction,
  GameMasterItemId,
  GameMasterQuestId,
  GameMasterRegionId,
  GameMasterWorldFlag,
  Language,
} from '@tiny-realms/shared';

/**
 * What the ids of the contract mean, in words for the prompt. The browser only sends ids, so a
 * changed client cannot tell the model another story. Numbers in here are checked against the
 * engine's in `tests/integration/contract.test.ts`.
 */

type WayText = {
  /** After "the hero tries to". */
  readonly attempt: string;
  /** After "the hero". */
  readonly done: string;
};

/**
 * A word that gives a quest away, as a pattern without its borders. In Polish with its endings.
 */
type Spoiler = Readonly<Record<Language, string>>;

type QuestText<Id extends GameMasterQuestId> = {
  readonly title: string;
  readonly giver: string;
  /** What it is about, told while it is still to be done. */
  readonly about: string;
  readonly ways: Readonly<Record<GameMasterApproachId<Id>, WayText>>;
  /**
   * Words that give the quest away. A reply may use them only when the prompt has them, so never
   * before the hero has heard of the quest.
   */
  readonly spoilers: readonly Spoiler[];
};

export const QUEST_TEXTS: { readonly [Id in GameMasterQuestId]: QuestText<Id> } = {
  lost_amulet: {
    title: 'The lost amulet',
    giver: 'the ranger',
    about:
      'The ranger lost a family amulet by the old ruins at the end of the path; a goblin prowls there.',
    ways: {
      persuade_goblin: {
        attempt: 'talk the goblin into giving the amulet back',
        done: 'talked the goblin into giving the amulet back',
      },
      steal_amulet: {
        attempt: 'take the amulet from the goblin unseen',
        done: 'took the amulet from the goblin unseen',
      },
      fight_goblin: { attempt: 'fight the goblin', done: 'beat the goblin and took the amulet' },
    },
    // The title screen tells of it.
    spoilers: [],
  },
  broken_bridge: {
    title: 'The broken bridge',
    giver: 'the village elder',
    about:
      'The old stone bridge beyond the ruins fell into the river, so nobody gets to Greyridge. Masons can mend it with 3 bundles of timber (lost along the paths: by the road from the camp, by the ruins, near the bridge) or 15 coins, or somebody very strong lifts the fallen stones at the bridge.',
    ways: {
      bring_timber: {
        attempt: 'give 3 bundles of timber for the bridge',
        done: 'brought the timber for the bridge',
      },
      pay_masons: { attempt: 'pay the masons 15 coins', done: 'paid the masons' },
      lift_stones: {
        attempt: 'lift the fallen stones of the bridge',
        done: 'lifted the fallen stones back by hand',
      },
    },
    spoilers: [
      { en: 'masons', pl: 'murarz\\p{L}*' },
      { en: 'timber', pl: 'wiązk\\p{L}*|wiązek' },
    ],
  },
  crab_trouble: {
    title: 'Crab trouble',
    giver: 'the fisherman',
    about:
      'Two big crabs plunder the bait in the crates on the shore of Mirror Lake, right of the pier. A quick hand could lure them into the lake with some bait; or the hero fights them.',
    ways: {
      lure_crabs: {
        attempt: 'lure the crabs into the lake',
        done: 'lured the crabs into the lake with bait',
      },
      fight_crabs: { attempt: 'fight the crabs', done: 'beat the crabs' },
    },
    spoilers: [{ en: 'crabs?', pl: 'krab\\p{L}*' }],
  },
  lost_healer: {
    title: 'The lost healer',
    giver: 'the innkeeper',
    about:
      'Mira, the healer of Birchford, went to pick herbs on a small island in the south of Gloomfen and has not come back.',
    ways: {
      sneak_past: {
        attempt: 'sneak past the mushrooms to Mira',
        done: 'sneaked past two poisonous mushrooms and freed Mira',
      },
      heave_trunk: {
        attempt: 'heave up the fallen tree to scare the mushrooms',
        done: 'scared off two poisonous mushrooms with a falling tree and freed Mira',
      },
      fight_mushrooms: {
        attempt: 'fight the mushrooms',
        done: 'beat two poisonous mushrooms and freed Mira',
      },
    },
    spoilers: [
      { en: 'Mira', pl: 'Mir(?:a|y|ze|ę|ą|o)' },
      { en: 'healer', pl: 'uzdrowiciel\\p{L}*' },
      { en: 'mushrooms?', pl: 'grzyb\\p{L}*' },
    ],
  },
  fen_lights: {
    title: 'Fen lights',
    giver: 'Mira',
    about:
      'Every night a light wanders over the old graveyard in the west of Gloomfen, and somebody weeps there. The dead who find no rest have mostly lost something.',
    ways: {
      comfort_ghost: {
        attempt: 'stay with the ghost and comfort it',
        done: 'listened to the ghost and comforted it',
      },
      bury_medallion: {
        attempt: "bury the ghost's medallion in its grave",
        // Only now does the ghost know its name.
        done: "buried the ghost's medallion in its grave, and the ghost remembered its name, Elmoren",
      },
      fight_ghost: { attempt: 'fight the ghost', done: 'fought the ghost' },
    },
    spoilers: [
      // Not "w duchu", which has nothing to do with ghosts.
      { en: 'ghost', pl: 'duch(?:a|owi|em|y|ów|om|ami|ach)?|zjaw(?:a|y|ę|ą|ie)' },
      { en: 'graveyard', pl: 'cmentarz\\p{L}*' },
      { en: 'medallion', pl: 'medalion\\p{L}*' },
    ],
  },
  silent_mine: {
    title: 'The silent mine',
    giver: 'the blacksmith',
    about:
      'Miners speak of a giant with one eye at the very end of the mine in Greyridge: over the bridge, up the canyon, along the rails. An old shaft back there has rotten props; bringing it down could help. No work for a beginner.',
    ways: {
      collapse_shaft: {
        attempt: 'bring down the old shaft',
        done: 'brought down the old shaft, and the cyclops fled',
      },
      treat_wound: {
        attempt: "let Mira treat the cyclops' wound",
        done: 'let Mira treat the wounded cyclops, and it left in peace',
      },
      fight_cyclops: { attempt: 'fight the cyclops', done: 'beat the cyclops' },
    },
    spoilers: [
      { en: 'cyclops', pl: 'cyklop\\p{L}*' },
      { en: 'one-eyed|one eye', pl: 'jednook\\p{L}*|jedn(?:o|ego|ym) ok(?:o|a|iem)' },
    ],
  },
};

export const REGION_TEXTS: Readonly<Record<GameMasterRegionId, string>> = {
  forgotten_forest: 'the Forgotten Forest, with the camp and the old ruins',
  birchford: 'the village of Birchford, her home',
  mirror_lake: 'Mirror Lake, with the pier',
  gloomfen: 'the swamp Gloomfen, where she was trapped on her island',
  greyridge: 'the bare mountains of Greyridge, with the mine',
};

export const FLAG_TEXTS: Readonly<Record<GameMasterWorldFlag, string>> = {
  bridge_mended: 'the masons have all they need for the bridge',
  bridge_open: 'the bridge to Greyridge can be crossed again',
  crabs_gone: 'the crabs are gone',
  mira_free: 'Mira is free',
  ghost_at_rest: 'the ghost is at rest and the graveyard is quiet',
  mine_free: 'no monster holds the end of the mine any more',
  mine_open: 'the miners are back at work',
};

export const ITEM_TEXTS: Readonly<Record<GameMasterItemId, string>> = {
  ranger_amulet: "the ranger's amulet",
  health_potion: 'healing potion',
  herbs: 'herbs',
  timber: 'bundle of timber',
  medallion: 'an old tarnished medallion',
};

const ENCOUNTER_TEXTS: Readonly<Record<GameMasterEncounterId, string>> = {
  goblin: 'the hero attacks the goblin',
  fen_ghost: 'the hero attacks the ghost',
};

type AnyWays = Readonly<Partial<Record<GameMasterApproachId, WayText>>>;

export function wayText(questId: GameMasterQuestId, approachId: GameMasterApproachId): WayText {
  const ways: AnyWays = QUEST_TEXTS[questId].ways;
  const way = ways[approachId];
  // The contract has already checked that the approach belongs to the quest.
  if (!way) throw new Error(`No text for ${questId}/${approachId}`);
  return way;
}

/** What an engine action means in the story. */
export function actionText(action: GameMasterEngineAction): string {
  switch (action.type) {
    case 'accept_quest':
      return `the hero promises help with "${QUEST_TEXTS[action.questId].title}"`;
    case 'turn_in_quest':
      return action.questId === 'lost_amulet'
        ? 'the hero hands the amulet to the ranger, which ends the quest'
        : `the hero reports that "${QUEST_TEXTS[action.questId].title}" is done, which ends the quest`;
    case 'attempt_approach':
      return `the hero tries to ${wayText(action.questId, action.approachId).attempt}`;
    case 'start_combat':
      return ENCOUNTER_TEXTS[action.encounterId];
    case 'rest':
      return action.place === 'inn'
        ? 'the hero takes a bed for the night and wakes up healed'
        : 'the hero rests by the campfire';
    case 'recruit_companion':
      return 'the hero asks Mira to come along, and she does';
    case 'dismiss_companion':
      return 'the hero asks Mira to wait at the inn, and she goes';
  }
}
