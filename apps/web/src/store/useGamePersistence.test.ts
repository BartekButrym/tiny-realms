import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PLAYER_MOVEMENT, createInitialGameState, isPositionFree } from '@tiny-realms/engine';
import { WORLD_COLLISION_MAP } from '../game/world/worldMap';
import { SAVE_KEY, readSave, toSavedGame, writeSave, fromSavedGame } from '../game/save/saveGame';
import { screenShown, useGameStore } from './gameStore';
import { useGamePersistence } from './useGamePersistence';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();
const rules = createInitialGameState();
const looted = { ...rules, player: { ...rules.player, coins: 7 }, chest: { opened: true } };

describe('saving the adventure', () => {
  beforeEach(() => {
    localStorage.clear();
    useGameStore.setState(initialState, true);
  });
  afterEach(() => localStorage.clear());

  it('saves after an action, with the hero where it stands', () => {
    renderHook(() => useGamePersistence());
    useGameStore.setState({ rules: looted });
    expect(readSave()?.rules.player.coins).toBe(7);
    expect(readSave()?.hero).toMatchObject(game().player.position);
  });

  it('drops the save when the hero falls', () => {
    writeSave(toSavedGame(looted, { x: 0, z: 0, facing: 0 }, false));
    renderHook(() => useGamePersistence());
    const fallen = {
      ...looted,
      player: { ...looted.player, hp: { ...looted.player.hp, current: 0 } },
    };
    useGameStore.setState({ rules: fallen });
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('saves nothing before the title screen is left', () => {
    renderHook(() => useGamePersistence());
    useGameStore.setState({ started: false });
    useGameStore.setState({ rules: looted });
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });
});

describe('the title screen with a saved adventure', () => {
  const saved = fromSavedGame(toSavedGame(looted, { x: -2, z: -3, facing: 0.5 }, false));

  beforeEach(() => {
    localStorage.clear();
    writeSave(toSavedGame(looted, { x: -2, z: -3, facing: 0.5 }, false));
    useGameStore.setState({ ...initialState, started: false, savedGame: saved }, true);
  });

  it('continues where the hero stood', () => {
    game().chooseOption(0);
    expect(screenShown(game())).toBeNull();
    expect(game().rules).toEqual(looted);
    expect(game().shownRules).toEqual(looted);
    expect(game().player.position).toEqual({ x: -2, z: -3 });
    expect(game().player.facing).toBe(0.5);
  });

  it('starts a new adventure and forgets the old one', () => {
    game().chooseOption(1);
    expect(screenShown(game())).toBeNull();
    expect(game().rules.player.coins).toBe(0);
    expect(localStorage.getItem(SAVE_KEY)).toBeNull();
  });

  it('puts a hero saved where a building stands now on free ground beside it', () => {
    // In the middle of the inn; before Birchford was built, this was a meadow.
    const inside = { x: 29.6, z: 16.2, facing: 0 };
    const old = fromSavedGame(toSavedGame(looted, inside, false));
    useGameStore.setState({ ...initialState, started: false, savedGame: old }, true);
    game().continueAdventure();
    const { position } = game().player;
    expect(isPositionFree(position, PLAYER_MOVEMENT.radius, WORLD_COLLISION_MAP)).toBe(true);
    expect(Math.hypot(position.x - inside.x, position.z - inside.z)).toBeLessThan(5);
  });
});
