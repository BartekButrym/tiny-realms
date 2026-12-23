import { CRAB_TROUBLE_COINS, CRAB_TROUBLE_XP, LURE_CRABS_DC } from '../../game/config';
import { CRABS_GONE } from '../flags';
import type { QuestDefinition } from '../types';

const PIER_CRABS = 'pier_crabs';

/**
 * Crab trouble (docs/EXPANSION.md, section 8): two crabs plunder the bait of the fisherman at Mirror
 * Lake. The hero lures them back into the lake or fights them. A lure that fails starts the fight.
 */
export const CRAB_TROUBLE: QuestDefinition = {
  id: 'crab_trouble',
  giver: 'fisherman',
  knownFromStart: false,
  prerequisites: [],
  objectives: [{ id: 'crabs', type: 'flag', flag: CRABS_GONE }],
  approaches: [
    {
      id: 'lure_crabs',
      type: 'check',
      check: { ability: 'dexterity', difficultyClass: LURE_CRABS_DC },
      companionAssists: true,
      requires: [],
      onSuccess: [{ type: 'set_flag', flag: CRABS_GONE }],
      onFailure: [
        { type: 'close_approach' },
        { type: 'start_combat', encounterId: PIER_CRABS, reason: 'lure_failed' },
      ],
      onCriticalFailure: [
        { type: 'close_approach' },
        { type: 'start_combat', encounterId: PIER_CRABS, reason: 'lure_failed' },
      ],
    },
    {
      id: 'fight_crabs',
      type: 'combat',
      encounterId: PIER_CRABS,
      onSuccess: [{ type: 'set_flag', flag: CRABS_GONE }],
    },
  ],
  pickups: [],
  rewards: { coins: CRAB_TROUBLE_COINS, xp: CRAB_TROUBLE_XP },
  setsFlags: [],
};
