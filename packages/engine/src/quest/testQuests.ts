import type { QuestCatalog } from './types';

/** Three small quests for the tests only; the game never sees them. */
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
    pickups: [],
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
    pickups: [],
    rewards: { coins: 0, xp: 0 },
    setsFlags: [],
  },
  well: {
    id: 'well',
    giver: 'smith',
    knownFromStart: false,
    prerequisites: [],
    objectives: [{ id: 'clear', type: 'flag', flag: 'well_clear' }],
    approaches: [
      {
        id: 'pay',
        type: 'cost',
        cost: { coins: 4, items: [{ itemId: 'herbs', quantity: 2 }] },
        requires: [],
        onSuccess: [{ type: 'set_flag', flag: 'well_clear' }],
      },
      {
        id: 'climb',
        type: 'check',
        check: { ability: 'dexterity', difficultyClass: 12 },
        cost: { items: [{ itemId: 'herbs', quantity: 1 }] },
        requires: [],
        onSuccess: [{ type: 'set_flag', flag: 'well_clear' }],
        onFailure: [{ type: 'close_approach' }],
        onCriticalFailure: [{ type: 'close_approach' }],
      },
      {
        id: 'fight',
        type: 'combat',
        encounterId: 'lake_crabs',
        onSuccess: [{ type: 'set_flag', flag: 'well_clear' }],
      },
    ],
    pickups: [
      { id: 'herbs_1', itemId: 'herbs' },
      { id: 'herbs_2', itemId: 'herbs' },
      { id: 'herbs_3', itemId: 'herbs' },
    ],
    rewards: { coins: 0, xp: 0 },
    setsFlags: [],
  },
};
