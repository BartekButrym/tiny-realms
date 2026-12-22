import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createActorMovement, gainXp, rngForRolls, type ScriptedRoll } from '@tiny-realms/engine';
import { isAwaitingChoice } from '../game/dialogue/dialogue';
import { getInteractable, type InteractableId } from '../game/interactables';
import { fromSavedGame, toSavedGame } from '../game/save/saveGame';
import { fightWith } from '../test/enemies';
import { useGameStore } from '../store/gameStore';
import { CharacterPanel } from './CharacterPanel';
import { PlayerHud } from './PlayerHud';
import { useInteractionKeys } from './useInteractionKeys';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();
const press = (code: string) => fireEvent.keyDown(document.activeElement ?? window, { code });
const panel = () => screen.queryByRole('dialog', { name: 'Your hero' });
const raise = (name: string) => screen.getByRole('button', { name: `Raise ${name}` });
const hint = () => screen.queryByRole('button', { name: /to spend$/ });
const d20 = (value: number): ScriptedRoll => ({ sides: 20, value });
const d6 = (value: number): ScriptedRoll => ({ sides: 6, value });

function Game() {
  useInteractionKeys();
  return (
    <>
      <PlayerHud />
      <CharacterPanel />
    </>
  );
}

function giveXp(amount: number) {
  const { rules } = game();
  const next = { ...rules, player: gainXp(rules.player, amount) };
  act(() => useGameStore.setState({ rules: next, shownRules: next }));
}

describe('CharacterPanel', () => {
  beforeEach(() => useGameStore.setState({ ...initialState, started: true }, true));

  it('opens and closes with C, closes with Escape, and takes the focus', () => {
    render(<Game />);
    press('KeyC');
    expect(panel()).toHaveFocus();
    press('KeyC');
    expect(panel()).not.toBeInTheDocument();
    press('KeyC');
    press('Escape');
    expect(panel()).not.toBeInTheDocument();
  });

  it('shows the level, the derived values and what each ability is for', () => {
    render(<Game />);
    press('KeyC');
    for (const text of ['Level 1', '0/100 XP', 'Health20/20', 'Armor class12', 'Persuading']) {
      expect(panel()).toHaveTextContent(text);
    }
    expect(raise('Strength')).toHaveAttribute('aria-disabled', 'true');
    expect(hint()).not.toBeInTheDocument();
  });

  it('spends a point with a number key', () => {
    giveXp(100);
    render(<Game />);
    press('KeyC');
    expect(raise('Dexterity')).toHaveAccessibleDescription('AC 12 → 13 · Theft and escape +2 → +3');
    press('Digit2');
    expect(game().rules.player.stats.dexterity).toBe(3);
    expect(panel()).toHaveTextContent('Armor class13');
    expect(panel()).not.toHaveTextContent('→');
    // No point is left, so nothing more happens, not even a refusal.
    const { rules, eventLog } = game();
    press('Digit2');
    press('Digit7');
    expect(game().rules).toBe(rules);
    expect(game().eventLog).toBe(eventLog);
  });

  it('spends a point with the focused button, which keeps the focus', () => {
    giveXp(100);
    render(<Game />);
    press('KeyC');
    raise('Constitution').focus();
    // The browser turns Enter on a button into a click; the game must not use the key as well.
    press('Enter');
    fireEvent.click(raise('Constitution'));
    expect(game().rules.player).toMatchObject({ unspentPoints: 0, hp: { current: 24, max: 24 } });
    expect(raise('Constitution')).toHaveFocus();
    expect(raise('Constitution')).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(raise('Constitution'));
    expect(game().rules.player.stats.constitution).toBe(3);
  });

  it('keeps the hero still and the other keys quiet, and stays shut in a fight', () => {
    const { position, interactionRange } = getInteractable('ranger');
    const beside = { x: position.x + interactionRange - 0.3, z: position.z };
    useGameStore.setState({ player: createActorMovement(beside) });
    render(<Game />);
    press('KeyC');
    act(() => game().movePlayer({ x: 1, z: 0 }, 0.5));
    for (const code of ['KeyE', 'Space', 'KeyM', 'KeyJ']) press(code);
    expect(game().player.position).toEqual(beside);
    expect(game()).toMatchObject({ dialogue: null, mapOpen: false, journalOpen: false });
    press('KeyC');
    const rules = { ...game().rules, combat: fightWith(game().rules, 'goblin') };
    act(() => useGameStore.setState({ rules, shownRules: rules }));
    press('KeyC');
    expect(panel()).not.toBeInTheDocument();
  });
});

describe('levels in the HUD', () => {
  beforeEach(() => useGameStore.setState({ ...initialState, started: true }, true));

  it('shows the way to the next level and the points waiting', () => {
    render(<Game />);
    const bar = screen.getByRole('meter', { name: 'Experience' });
    giveXp(300);
    expect(bar).toHaveAttribute('aria-valuenow', '50');
    expect(bar).toHaveAttribute('aria-valuemax', '200');
    expect(screen.getByRole('region', { name: 'Hero' })).toHaveTextContent('Level 3');
    expect(hint()).toHaveTextContent('2 ability points to spend');
    fireEvent.click(screen.getByRole('button', { name: /to spend$/ }));
    expect(panel()).toBeInTheDocument();
    giveXp(400);
    expect(bar).toHaveAttribute('aria-valuetext', 'Max level');
  });

  it('waits for the dice before it shows a new level', () => {
    render(<Game />);
    // Until stage 13 no roll brings XP, so the rules run ahead of the shown ones by hand.
    act(() => {
      const { rules } = game();
      const hurt = { ...rules.player, hp: { current: 5, max: 20 } };
      const inventory = [{ id: 'health_potion', quantity: 1 }] as const;
      const wounded = { ...rules, player: { ...hurt, inventory } };
      useGameStore.setState({ rules: wounded, shownRules: wounded, rng: rngForRolls([d6(1)]) });
      game().applyItem('health_potion');
      const after = game().rules;
      useGameStore.setState({ rules: { ...after, player: gainXp(after.player, 100) } });
    });
    expect(game().pendingRolls).not.toHaveLength(0);
    expect(screen.getByRole('region', { name: 'Hero' })).toHaveTextContent('Level 1');
    expect(hint()).not.toBeInTheDocument();
    act(() => game().skipRolls());
    expect(screen.getByRole('region', { name: 'Hero' })).toHaveTextContent('Level 2');
    expect(hint()).toBeInTheDocument();
  });
});

describe('the reward for the amulet', () => {
  beforeEach(() => useGameStore.setState({ ...initialState, started: true }, true));

  function readOn() {
    game().skipRolls();
    for (let i = 0; i < 12; i += 1) {
      const { dialogue } = game();
      if (!dialogue || isAwaitingChoice(dialogue)) return;
      game().advanceDialogue();
    }
  }

  function talkTo(id: InteractableId) {
    const { position, interactionRange } = getInteractable(id);
    const beside = { x: position.x + interactionRange - 0.3, z: position.z };
    act(() => {
      useGameStore.setState({ player: createActorMovement(beside) });
      game().interact();
      readOn();
    });
  }

  function choose(prefix: string, rolls: readonly ScriptedRoll[] = []) {
    act(() => {
      const labels = game().dialogue?.choices.map(({ label }) => label) ?? [];
      const index = labels.findIndex((label) => label.startsWith(prefix));
      expect(index, `${prefix} in ${labels.join(' | ')}`).toBeGreaterThanOrEqual(0);
      useGameStore.setState({ rng: rngForRolls(rolls) });
      game().chooseOption(index);
    });
  }

  it('is a point that can be spent, survives a reload and counts in the next roll', () => {
    render(<Game />);
    talkTo('ranger');
    choose('I will help you');
    act(() => game().closeDialogue());
    talkTo('goblin');
    choose('Try to persuade', [d20(15)]);
    act(() => {
      readOn();
      game().closeDialogue();
    });
    talkTo('ranger');
    choose('Here is your amulet');
    expect(hint()).toHaveTextContent('1 ability point to spend');
    act(() => {
      readOn();
      game().closeDialogue();
      game().dismissEnding();
    });
    press('KeyC');
    press('Digit1');
    press('Escape');

    act(() => {
      const { rules, player, dismissedEnding, discoveredRegions, trackedQuest } = game();
      const hero = { ...player.position, facing: player.facing };
      const save = toSavedGame(rules, hero, dismissedEnding, discoveredRegions, trackedQuest);
      const savedGame = fromSavedGame(JSON.parse(JSON.stringify(save)));
      useGameStore.setState({ ...initialState, started: false, savedGame }, true);
      game().continueAdventure();
      expect(game().rules).toEqual(rules);
    });
    expect(game().rules.player).toMatchObject({
      level: 2,
      unspentPoints: 0,
      stats: { strength: 3 },
    });

    talkTo('goblin');
    choose('Attack the goblin.');
    act(() => {
      useGameStore.setState({ rng: rngForRolls([d20(9), d6(3), d20(2)]) });
      game().chooseInCombat('1');
    });
    expect(game().rules.enemies.goblin?.hp.current).toBe(3);
  });
});
