import { HEAVE_TRUNK_DC, LOST_HEALER_XP, SNEAK_TO_MIRA_DC } from '../../game/config';
import { MIRA_FREE } from '../flags';
import type { ApproachEffect, QuestDefinition } from '../types';

const MUSHROOMS = 'island_mushrooms';
const FREED: readonly ApproachEffect[] = [{ type: 'set_flag', flag: MIRA_FREE }];
const NOTICED: readonly ApproachEffect[] = [
  { type: 'close_approach' },
  { type: 'start_combat', encounterId: MUSHROOMS, reason: 'sneak_noticed' },
];

/**
 * The lost healer (docs/EXPANSION.md, section 8): two poisonous mushrooms keep Mira on an island in
 * Gloomfen. Every way gets rid of them; the hero then tells the innkeeper, and Mira is back at the
 * inn. A sneak that fails starts the fight, a tree that is too heavy only stays where it is.
 */
export const LOST_HEALER: QuestDefinition = {
  id: 'lost_healer',
  giver: 'innkeeper',
  knownFromStart: false,
  prerequisites: [],
  objectives: [{ id: 'free_mira', type: 'flag', flag: MIRA_FREE }],
  approaches: [
    {
      id: 'sneak_past',
      type: 'check',
      check: { ability: 'dexterity', difficultyClass: SNEAK_TO_MIRA_DC },
      requires: [],
      onSuccess: FREED,
      onFailure: NOTICED,
      onCriticalFailure: NOTICED,
    },
    {
      id: 'heave_trunk',
      type: 'check',
      check: { ability: 'strength', difficultyClass: HEAVE_TRUNK_DC },
      requires: [],
      onSuccess: FREED,
      onFailure: [{ type: 'close_approach' }],
      onCriticalFailure: [{ type: 'close_approach' }],
    },
    { id: 'fight_mushrooms', type: 'combat', encounterId: MUSHROOMS, onSuccess: FREED },
  ],
  pickups: [],
  rewards: { coins: 0, xp: LOST_HEALER_XP },
  setsFlags: [],
};
