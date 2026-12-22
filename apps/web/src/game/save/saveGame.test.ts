import { beforeEach, describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialGameState,
  createSeededRng,
  questState,
  type GameState,
} from '@tiny-realms/engine';
import { AMULET_FOUND, withAmuletQuest } from '../../test/quests';
import { getRegion } from '../world/regions';
import savesV1 from './fixtures/savesV1.json';
import {
  SAVE_KEY,
  clearSave,
  fromSavedGame,
  readSave,
  shouldKeepSave,
  toSavedGame,
  writeSave,
} from './saveGame';

const fresh = createInitialGameState();
const midQuest: GameState = {
  ...withAmuletQuest(fresh, AMULET_FOUND),
  player: {
    ...fresh.player,
    hp: { ...fresh.player.hp, current: fresh.player.hp.max - 3 },
    coins: 12,
    inventory: [
      { id: 'ranger_amulet', quantity: 1 },
      { id: 'health_potion', quantity: 2 },
    ],
  },
  goblin: { ...fresh.goblin, hasAmulet: false, disposition: 'friendly' },
  chest: { opened: true },
};
const found = ['forgotten_forest', 'birchford'] as const;
const hero = { x: -3.5, z: -4.25, facing: 1.2 };
const save = (rules: GameState, tracked: string | null = 'lost_amulet') =>
  toSavedGame(rules, hero, false, found, tracked);

describe('saved game', () => {
  beforeEach(() => localStorage.clear());

  it('comes back as the same adventure, with the rules from the engine', () => {
    const loaded = fromSavedGame(JSON.parse(JSON.stringify(save(midQuest))));
    expect(loaded).toEqual({
      rules: midQuest,
      hero,
      endingDismissed: false,
      discoveredRegions: found,
      trackedQuest: 'lost_amulet',
    });
  });

  it('keeps a fight in progress', () => {
    const fighting: GameState = { ...fresh, combat: { round: 3 } };
    expect(fromSavedGame(save(fighting))?.rules.combat).toEqual({ round: 3 });
  });

  it('refuses broken, foreign or impossible saves', () => {
    const good = save(midQuest);
    expect(fromSavedGame(null)).toBeNull();
    expect(fromSavedGame({ ...good, version: 99 })).toBeNull();
    const tooMuchHp = structuredClone(good);
    tooMuchHp.rules.player.hp = 999;
    expect(fromSavedGame(tooMuchHp)).toBeNull();
    const twoAmulets = structuredClone(good);
    twoAmulets.rules.player.inventory[0] = { id: 'ranger_amulet', quantity: 2 };
    expect(fromSavedGame(twoAmulets)).toBeNull();
    const unknownItem = structuredClone(good) as unknown as {
      rules: { player: { inventory: { id: string; quantity: number }[] } };
    };
    unknownItem.rules.player.inventory.push({ id: 'dragon_egg', quantity: 1 });
    expect(fromSavedGame(unknownItem)).toBeNull();
  });

  it('refuses quests that cannot be', () => {
    const good = save(midQuest);
    const withQuests = (quests: object, flags: readonly string[] = []) =>
      fromSavedGame({ ...good, rules: { ...good.rules, quests, flags } });
    const amulet = good.rules.quests.lost_amulet;
    expect(withQuests({ lost_amulet: amulet })).not.toBeNull();
    expect(withQuests({ lost_amulet: amulet, dragon: amulet })).toBeNull();
    expect(withQuests({ constructor: amulet })).toBeNull();
    expect(withQuests({ lost_amulet: { ...amulet, status: 'amulet_found' } })).toBeNull();
    expect(withQuests({ lost_amulet: { ...amulet, approach: 'bribe' } })).toBeNull();
    expect(withQuests({ lost_amulet: { ...amulet, progress: { amulet: 2 } } })).toBeNull();
    expect(withQuests({ lost_amulet: { ...amulet, progress: { ring: 1 } } })).toBeNull();
    expect(withQuests({ lost_amulet: amulet }, ['moon_fell'])).toBeNull();
  });

  it('starts a quest the save does not know yet, and follows what is in the bag', () => {
    const good = save(midQuest);
    const older = fromSavedGame({ ...good, rules: { ...good.rules, quests: {} } });
    expect(older && questState(older.rules, 'lost_amulet')).toEqual({
      status: 'available',
      known: true,
      progress: { amulet: 1 },
      approach: null,
    });
    const emptyBag = structuredClone(good);
    emptyBag.rules.player.inventory = [];
    const loaded = fromSavedGame(emptyBag);
    expect(loaded && questState(loaded.rules, 'lost_amulet').status).toBe('active');
  });

  it('picks a quest to track when the saved one is none', () => {
    for (const tracked of [null, 'dragon', 'toString']) {
      expect(fromSavedGame(save(midQuest, tracked))?.trackedQuest).toBe('lost_amulet');
    }
  });

  it('is never kept for a fallen hero', () => {
    const fallen: GameState = {
      ...fresh,
      player: { ...fresh.player, hp: { ...fresh.player.hp, current: 0 } },
    };
    expect(shouldKeepSave(fallen)).toBe(false);
    expect(fromSavedGame(save(fallen))).toBeNull();
  });

  it('lives in localStorage and survives unreadable data', () => {
    writeSave(toSavedGame(midQuest, hero, true, found, 'lost_amulet'));
    expect(readSave()?.endingDismissed).toBe(true);
    localStorage.setItem(SAVE_KEY, '{oops');
    expect(readSave()).toBeNull();
    clearSave();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });
});

/** Written by the game as it was before stage 11 (commit ab6e26e). */
describe('a version 1 save', () => {
  it.each([
    ['notStarted', 'available', 0, null],
    ['active', 'active', 0, null],
    ['inCombat', 'active', 0, null],
    ['amuletFound', 'ready_to_turn_in', 1, 'persuade_goblin'],
    ['completedByPersuasion', 'completed', 1, 'persuade_goblin'],
    ['completedByTheft', 'completed', 1, 'steal_amulet'],
    ['completedByCombat', 'completed', 1, 'fight_goblin'],
    ['foundBeforeTheRanger', 'available', 1, 'steal_amulet'],
    ['beforeTheWorldMap', 'ready_to_turn_in', 1, 'persuade_goblin'],
  ] as const)('"%s" becomes %s', (name, status, amulet, approach) => {
    const loaded = fromSavedGame(savesV1[name]);
    expect(loaded && questState(loaded.rules, 'lost_amulet')).toEqual({
      status,
      known: true,
      progress: { amulet },
      approach,
    });
  });

  it.each(Object.entries(savesV1))('"%s" keeps everything else', (_, old) => {
    const loaded = fromSavedGame(old);
    const { player, goblin, chestOpened, combatRound } = old.rules;
    expect(loaded).toMatchObject({
      hero: old.hero,
      endingDismissed: old.endingDismissed,
      trackedQuest: 'lost_amulet',
      rules: {
        player: { hp: { current: player.hp }, coins: player.coins, inventory: player.inventory },
        goblin: {
          hp: { current: goblin.hp },
          alive: goblin.alive,
          hasAmulet: goblin.hasAmulet,
          disposition: goblin.disposition,
        },
        chest: { opened: chestOpened },
        flags: [],
      },
    });
    expect(loaded?.rules.combat?.round ?? null).toBe(combatRound);
  });

  it('goes on to the end: the amulet found early is handed over', () => {
    const loaded = fromSavedGame(savesV1.foundBeforeTheRanger);
    if (!loaded) throw new Error('not loaded');
    const rng = createSeededRng(1);
    const questId = 'lost_amulet';
    const accepted = applyAction(loaded.rules, { type: 'accept_quest', questId }, rng).state;
    const done = applyAction(accepted, { type: 'turn_in_quest', questId }, rng).state;
    expect(questState(done, questId).status).toBe('completed');
    expect(done.player.coins).toBe(10);
  });

  it('from before the world map knows the forest and the place it was made in', () => {
    const old = savesV1.beforeTheWorldMap;
    expect(fromSavedGame(old)?.discoveredRegions).toEqual(['forgotten_forest']);
    const inVillage = { ...old, hero: { ...getRegion('birchford').center, facing: 0 } };
    expect(fromSavedGame(inVillage)?.discoveredRegions).toEqual(['forgotten_forest', 'birchford']);
  });

  it('is refused when it is broken', () => {
    const { active } = savesV1;
    expect(fromSavedGame({ ...active, hero: null })).toBeNull();
    expect(fromSavedGame({ ...active, rules: { ...active.rules, quest: 'lost' } })).toBeNull();
    const player = { ...active.rules.player, hp: 999 };
    expect(fromSavedGame({ ...active, rules: { ...active.rules, player } })).toBeNull();
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...active, rules: {} }));
    expect(readSave()).toBeNull();
    localStorage.clear();
  });
});
