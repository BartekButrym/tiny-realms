import { COLLAPSE_SHAFT_DC, SILENT_MINE_COINS, SILENT_MINE_XP } from '../../game/config';
import { MINE_FREE, MINE_OPEN } from '../flags';
import type { ApproachEffect, QuestDefinition } from '../types';

const MONSTERS = 'silent_mine';
const FREED: readonly ApproachEffect[] = [{ type: 'set_flag', flag: MINE_FREE }];
const NOTICED: readonly ApproachEffect[] = [
  { type: 'close_approach' },
  { type: 'start_combat', encounterId: MONSTERS, reason: 'shaft_noticed' },
];

/**
 * The silent mine (docs/EXPANSION.md, section 8), the finale: a wounded cyclops and two skulls hold
 * the mine of Greyridge. Bringing down the old shaft scares them off; failing at it starts the fight. With
 * Mira the wound can be treated instead.
 */
export const SILENT_MINE: QuestDefinition = {
  id: 'silent_mine',
  giver: 'blacksmith',
  knownFromStart: false,
  prerequisites: ['broken_bridge'],
  objectives: [{ id: 'free_mine', type: 'flag', flag: MINE_FREE }],
  approaches: [
    {
      id: 'collapse_shaft',
      type: 'check',
      check: { ability: 'dexterity', difficultyClass: COLLAPSE_SHAFT_DC },
      companionAssists: true,
      requires: [],
      onSuccess: FREED,
      onFailure: NOTICED,
      onCriticalFailure: NOTICED,
    },
    {
      // Only Mira can do it, and only while the cyclops lets anybody come near.
      id: 'treat_wound',
      type: 'cost',
      cost: {},
      requires: [
        { type: 'companion_follows' },
        { type: 'enemy_not_hostile', enemyId: 'mine_cyclops' },
      ],
      onSuccess: FREED,
    },
    { id: 'fight_cyclops', type: 'combat', encounterId: MONSTERS, onSuccess: FREED },
  ],
  pickups: [],
  rewards: { coins: SILENT_MINE_COINS, xp: SILENT_MINE_XP },
  setsFlags: [MINE_OPEN],
};
