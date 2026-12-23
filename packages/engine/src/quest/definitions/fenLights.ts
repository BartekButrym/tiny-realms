import {
  COMFORT_GHOST_DC,
  COMFORT_GHOST_WITH_MIRA_DC,
  FEN_LIGHTS_COINS,
  FEN_LIGHTS_XP,
} from '../../game/config';
import { GHOST_AT_REST } from '../flags';
import type { ApproachEffect, QuestDefinition } from '../types';

const AT_REST: readonly ApproachEffect[] = [{ type: 'set_flag', flag: GHOST_AT_REST }];

/**
 * Fen lights (docs/EXPANSION.md, section 8): a ghost haunts the graveyard of Gloomfen. It can be
 * talked to, which is easier with Mira there, given back its medallion or fought. Words that fail only end the talk.
 */
export const FEN_LIGHTS: QuestDefinition = {
  id: 'fen_lights',
  giver: 'mira',
  knownFromStart: false,
  prerequisites: ['lost_healer'],
  objectives: [{ id: 'lay_ghost', type: 'flag', flag: GHOST_AT_REST }],
  approaches: [
    {
      id: 'comfort_ghost',
      type: 'check',
      check: { ability: 'charisma', difficultyClass: COMFORT_GHOST_DC },
      difficultyClassWithCompanion: COMFORT_GHOST_WITH_MIRA_DC,
      requires: [],
      onSuccess: AT_REST,
      onFailure: [{ type: 'close_approach' }],
      onCriticalFailure: [{ type: 'close_approach' }],
    },
    {
      id: 'bury_medallion',
      type: 'cost',
      cost: { items: [{ itemId: 'medallion', quantity: 1 }] },
      requires: [],
      onSuccess: AT_REST,
    },
    { id: 'fight_ghost', type: 'combat', encounterId: 'fen_ghost', onSuccess: AT_REST },
  ],
  pickups: [{ id: 'ghost_medallion', itemId: 'medallion' }],
  rewards: { coins: FEN_LIGHTS_COINS, xp: FEN_LIGHTS_XP },
  setsFlags: [],
};
