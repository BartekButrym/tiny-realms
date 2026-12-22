import type { QuestCatalog } from './types';

/** Two small quests for the tests only; the game never sees them. */
export const TEST_QUESTS: QuestCatalog = {
  errand: {
    id: 'errand',
    giver: 'miller',
    knownFromStart: false,
    prerequisites: [],
    objectives: [
      { id: 'herbs', type: 'have_item', itemId: 'herbs', quantity: 3 },
      { id: 'mill', type: 'reach_place', placeId: 'mill' },
      { id: 'baker', type: 'talk_to', characterId: 'baker' },
    ],
    approaches: [],
    rewards: { coins: 4, xp: 250 },
    setsFlags: ['mill_runs'],
  },
  gate: {
    id: 'gate',
    giver: 'guard',
    knownFromStart: false,
    prerequisites: ['errand'],
    objectives: [
      { id: 'goblin', type: 'defeat', enemyId: 'goblin', quantity: 1 },
      { id: 'open', type: 'flag', flag: 'gate_open' },
    ],
    approaches: [
      {
        id: 'force',
        type: 'check',
        check: { ability: 'strength', difficultyClass: 10 },
        requires: [],
        onSuccess: [{ type: 'set_flag', flag: 'gate_open' }],
        onFailure: [],
        onCriticalFailure: [],
      },
    ],
    rewards: { coins: 0, xp: 0 },
    setsFlags: [],
  },
};
