import { beforeEach, describe, expect, it } from 'vitest';
import { createInitialGameState, type GameState } from '@tiny-realms/engine';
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
const hero = { x: -3.5, z: -4.25, facing: 1.2 };

describe('saved game', () => {
  beforeEach(() => localStorage.clear());

  it('comes back as the same adventure, with the rules from the engine', () => {
    const loaded = fromSavedGame(JSON.parse(JSON.stringify(toSavedGame(midQuest, hero, false))));
    expect(loaded).toEqual({ rules: midQuest, hero, endingDismissed: false });
  });

  it('keeps a fight in progress', () => {
    const fighting: GameState = { ...fresh, combat: { round: 3 } };
    expect(fromSavedGame(toSavedGame(fighting, hero, false))?.rules.combat).toEqual({ round: 3 });
  });

  it('refuses broken, foreign or impossible saves', () => {
    const good = toSavedGame(midQuest, hero, false);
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
    expect(fromSavedGame(toSavedGame(fallen, hero, false))).toBeNull();
  });

  it('lives in localStorage and survives unreadable data', () => {
    writeSave(toSavedGame(midQuest, hero, true));
    expect(readSave()?.endingDismissed).toBe(true);
    localStorage.setItem(SAVE_KEY, '{oops');
    expect(readSave()).toBeNull();
    clearSave();
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });
});
