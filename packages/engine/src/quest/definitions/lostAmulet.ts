import {
  LOST_AMULET_XP,
  PERSUADE_GOBLIN_DC,
  QUEST_REWARD_COINS,
  STEAL_AMULET_DC,
} from '../../game/config';
import type { CombatStartReason } from '../../game/types';
import type { QuestDefinition } from '../types';

const GOBLIN = 'goblin';
const HOLDS_AMULET = {
  type: 'enemy_holds_item',
  enemyId: GOBLIN,
  itemId: 'ranger_amulet',
} as const;
const TAKE_AMULET = {
  type: 'take_from_enemy',
  enemyId: GOBLIN,
  itemId: 'ranger_amulet',
} as const;
const attack = (reason: CombatStartReason) =>
  ({ type: 'start_combat', encounterId: GOBLIN, reason }) as const;

/**
 * The lost amulet (GDD 3.2–3.4): the ranger's family amulet is with the goblin in the ruins. The
 * title screen tells the story, so the hero knows of the quest before meeting the ranger. The
 * goblin does not have to die.
 */
export const LOST_AMULET: QuestDefinition = {
  id: 'lost_amulet',
  giver: 'ranger',
  knownFromStart: true,
  prerequisites: [],
  objectives: [{ id: 'amulet', type: 'have_item', itemId: 'ranger_amulet', quantity: 1 }],
  approaches: [
    {
      // Success: the goblin hands the amulet over and turns friendly. Failure: it turns hostile
      // and will not listen again. Critical failure: it also attacks.
      id: 'persuade_goblin',
      type: 'check',
      check: { ability: 'charisma', difficultyClass: PERSUADE_GOBLIN_DC },
      requires: [HOLDS_AMULET, { type: 'enemy_not_hostile', enemyId: GOBLIN }],
      onSuccess: [{ type: 'enemy_disposition', enemyId: GOBLIN, to: 'friendly' }, TAKE_AMULET],
      onFailure: [{ type: 'enemy_disposition', enemyId: GOBLIN, to: 'hostile' }],
      onCriticalFailure: [attack('persuasion_backfired')],
    },
    {
      // Success: the amulet changes hands unnoticed, the goblin's mood stays as it was. Any
      // failure: the goblin notices and attacks.
      id: 'steal_amulet',
      type: 'check',
      check: { ability: 'dexterity', difficultyClass: STEAL_AMULET_DC },
      requires: [HOLDS_AMULET],
      onSuccess: [TAKE_AMULET],
      onFailure: [attack('theft_noticed')],
      onCriticalFailure: [attack('theft_noticed')],
    },
    { id: 'fight_goblin', type: 'combat', encounterId: GOBLIN, onSuccess: [] },
  ],
  pickups: [],
  rewards: { coins: QUEST_REWARD_COINS, xp: LOST_AMULET_XP },
  setsFlags: [],
};
