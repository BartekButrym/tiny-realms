import { beforeEach, describe, expect, it } from 'vitest';
import { createInitialGameState, type GameState } from '@tiny-realms/engine';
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
  ...fresh,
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
  quest: { ...fresh.quest, status: 'amulet_found' },
  chest: { opened: true },
};
const found = ['forgotten_forest', 'birchford'] as const;
const hero = { x: -3.5, z: -4.25, facing: 1.2 };

describe('saved game', () => {
  beforeEach(() => localStorage.clear());

  it('comes back as the same adventure, with the rules from the engine', () => {
    const loaded = fromSavedGame(
      JSON.parse(JSON.stringify(toSavedGame(midQuest, hero, false, found))),
    );
    expect(loaded).toEqual({
      rules: midQuest,
      hero,
      endingDismissed: false,
      discoveredRegions: found,
    });
  });

  it('keeps a fight in progress', () => {
    const fighting: GameState = { ...fresh, combat: { round: 3 } };
    expect(fromSavedGame(toSavedGame(fighting, hero, false, found))?.rules.combat).toEqual({
      round: 3,
    });
  });

  it('loads a save from before the world map, with the forest and the place it was made in', () => {
    const old = (at: { x: number; z: number }) => {
      const { discoveredRegions: _, ...rest } = toSavedGame(
        midQuest,
        { ...hero, ...at },
        false,
        [],
      );
      expect(rest.version).toBe(1);
      return fromSavedGame(JSON.parse(JSON.stringify(rest)));
    };
    expect(old(hero)?.rules).toEqual(midQuest);
    expect(old(hero)?.discoveredRegions).toEqual(['forgotten_forest']);
    expect(old(getRegion('birchford').center)?.discoveredRegions).toEqual([
      'forgotten_forest',
      'birchford',
    ]);
  });

  it.each(Object.entries(savesV1))('loads the version 1 save "%s"', (_, save) => {
    const loaded = fromSavedGame(save);
    expect(loaded?.rules.player.coins).toBe(save.rules.player.coins);
    expect(loaded?.hero).toEqual(save.hero);
  });

  it('refuses broken, foreign or impossible saves', () => {
    const good = toSavedGame(midQuest, hero, false, found);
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

  it('is never kept for a fallen hero', () => {
    const fallen: GameState = {
      ...fresh,
      player: { ...fresh.player, hp: { ...fresh.player.hp, current: 0 } },
    };
    expect(shouldKeepSave(fallen)).toBe(false);
    expect(fromSavedGame(toSavedGame(fallen, hero, false, found))).toBeNull();
  });

  it('lives in localStorage and survives unreadable data', () => {
    writeSave(toSavedGame(midQuest, hero, true, found));
    expect(readSave()?.endingDismissed).toBe(true);
    localStorage.setItem(SAVE_KEY, '{oops');
    expect(readSave()).toBeNull();
    clearSave();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });
});
