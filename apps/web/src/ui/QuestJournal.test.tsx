import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createActorMovement,
  questState,
  rngForRolls,
  type ScriptedRoll,
} from '@tiny-realms/engine';
import { combatChoices } from '../game/combat/combatView';
import { isAwaitingChoice } from '../game/dialogue/dialogue';
import { getInteractable, type InteractableId } from '../game/interactables';
import { fromSavedGame, toSavedGame } from '../game/save/saveGame';
import { isCombatShown, screenShown, useGameStore } from '../store/gameStore';
import { withAmuletQuest } from '../test/quests';
import { QuestJournal } from './QuestJournal';
import { useInteractionKeys } from './useInteractionKeys';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();
const press = (code: string) => fireEvent.keyDown(window, { code });
const book = () => screen.queryByRole('dialog', { name: 'Quest journal' });
const d20 = (value: number): ScriptedRoll => ({ sides: 20, value });
const d6 = (value: number): ScriptedRoll => ({ sides: 6, value });

function Game() {
  useInteractionKeys();
  return <QuestJournal />;
}

describe('QuestJournal', () => {
  beforeEach(() => useGameStore.setState({ ...initialState, started: true }, true));

  it('opens and closes with J, and closes with Escape', () => {
    render(<Game />);
    press('KeyJ');
    expect(book()).toBeInTheDocument();
    press('KeyJ');
    expect(book()).not.toBeInTheDocument();
    press('KeyJ');
    press('Escape');
    expect(book()).not.toBeInTheDocument();
  });

  it('keeps the hero still, and the map and the other keys quiet', () => {
    const { position, interactionRange } = getInteractable('ranger');
    const beside = { x: position.x + interactionRange - 0.3, z: position.z };
    useGameStore.setState({ player: createActorMovement(beside) });
    render(<Game />);
    press('KeyJ');
    act(() => game().movePlayer({ x: 1, z: 0 }, 0.5));
    for (const code of ['KeyE', 'Space', 'KeyM']) press(code);
    expect(game().player.position).toEqual(beside);
    expect(game()).toMatchObject({ dialogue: null, jumping: false, mapOpen: false });
    expect(book()).toBeInTheDocument();
    press('Escape');
    press('KeyE');
    expect(game().dialogue).not.toBeNull();
    press('KeyJ');
    expect(book()).not.toBeInTheDocument();
  });

  it('tracks a quest with its number or a click', () => {
    render(<Game />);
    press('KeyJ');
    for (const track of [
      () => press('Digit1'),
      () => fireEvent.click(screen.getByRole('button', { name: /Track/ })),
    ]) {
      act(() => useGameStore.setState({ trackedQuest: null }));
      expect(screen.getByRole('button', { name: /Track/ })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
      track();
      expect(game().trackedQuest).toBe('lost_amulet');
      expect(screen.getByRole('button', { name: /Tracked/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    }
    press('Digit2');
    expect(game().trackedQuest).toBe('lost_amulet');
  });

  it('says so when the hero has not heard of any quest', () => {
    const rules = withAmuletQuest(game().rules, { known: false });
    useGameStore.setState({ rules, shownRules: rules, journalOpen: true });
    render(<Game />);
    expect(book()).toHaveTextContent('You have not heard of any quests yet.');
    expect(book()).not.toHaveTextContent('Amulet');
  });

  it('lists the ways to do a quest and marks the failed one, not only by colour', () => {
    const { rules } = game();
    const broken_bridge = {
      ...questState(rules, 'broken_bridge'),
      status: 'active',
      known: true,
      closed: ['lift_stones'],
    } as const;
    const next = { ...rules, quests: { ...rules.quests, broken_bridge } };
    useGameStore.setState({ rules: next, shownRules: next, journalOpen: true });
    render(<Game />);
    const items = within(screen.getByRole('list', { name: 'Ways' })).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('(0/3)');
    expect(items[0]).not.toHaveTextContent('Failed:');
    expect(items[2]).toHaveTextContent('Failed: Lift the fallen stones');
  });

  it('does not give away the place of a region that is not discovered', () => {
    useGameStore.setState({ journalOpen: true });
    render(<Game />);
    expect(book()).toHaveTextContent('Where: The ranger at the camp, Forgotten Forest');
    act(() => useGameStore.setState({ discoveredRegions: [] }));
    expect(book()).toHaveTextContent('Where: The ranger at the camp');
    expect(book()).not.toHaveTextContent('Forgotten Forest');
  });
});

describe('the journal through the lost amulet', () => {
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
      const state = game();
      const inCombat = isCombatShown(state) ? combatChoices(state.rules, state.combatResult) : null;
      const labels = (inCombat ?? state.dialogue?.choices ?? []).map((choice) => choice.label);
      const index = labels.findIndex((label) => label.startsWith(prefix));
      expect(index, `${prefix} in ${labels.join(' | ')}`).toBeGreaterThanOrEqual(0);
      useGameStore.setState({ rng: rngForRolls(rolls) });
      const key = inCombat?.[index]?.key;
      if (key === undefined) game().chooseOption(index);
      else game().chooseInCombat(key);
      readOn();
    });
  }

  /** Closes the page and comes back: only the save is left. */
  function reload() {
    act(() => {
      const { rules, player, dismissedEnding, discoveredRegions, trackedQuest } = game();
      const hero = { ...player.position, facing: player.facing };
      const save = toSavedGame(rules, hero, dismissedEnding, discoveredRegions, trackedQuest);
      const savedGame = fromSavedGame(JSON.parse(JSON.stringify(save)));
      expect(savedGame).not.toBeNull();
      useGameStore.setState({ ...initialState, started: false, savedGame }, true);
      game().continueAdventure();
      expect(game().rules).toEqual(rules);
      expect(game().trackedQuest).toBe(trackedQuest);
    });
  }

  function expectJournal(section: string, ...texts: string[]) {
    press('KeyJ');
    const region = screen.getByRole('region', { name: section });
    for (const text of texts) expect(region).toHaveTextContent(text);
    expect(screen.getAllByRole('region')).toHaveLength(1);
    press('KeyJ');
  }

  const byTalk = () => choose('Try to persuade', [d20(15)]);
  const byTheft = () => choose('Try to take', [d20(15)]);
  const byFight = () => {
    choose('Attack the goblin');
    choose('Attack', [d20(18), d6(6), d20(2)]);
    choose('Attack', [d20(18), d6(6)]);
    choose('Continue');
  };

  it.each([
    ['persuasion', byTalk, 'handed the amulet back willingly'],
    ['theft', byTheft, 'before it noticed'],
    ['a fight', byFight, 'fell in battle'],
  ])('is right at every step of the way by %s, also after a reload', (_, win, how) => {
    render(<Game />);
    expectJournal('Available', 'The Lost Amulet', 'Next: Talk to the ranger at the camp.');

    talkTo('ranger');
    choose('I will help you');
    act(() => game().closeDialogue());
    reload();
    expectJournal('Active', '○', 'Next: Find the ranger', 'Where: The old ruins, Forgotten Forest');

    talkTo('goblin');
    win();
    act(() => game().closeDialogue());
    reload();
    expectJournal('Active', '✓', 'Next: Bring the amulet back to the ranger.', how);

    talkTo('ranger');
    choose('Here is your amulet');
    act(() => game().closeDialogue());
    expect(screenShown(game())).toBe('ending');
    act(() => game().dismissEnding());
    reload();
    expect(screenShown(game())).toBeNull();
    expectJournal('Completed', '✓', 'Completed: the ranger has the amulet back.', how);
    expect(game().rules.player.coins).toBe(10);
  });
});
