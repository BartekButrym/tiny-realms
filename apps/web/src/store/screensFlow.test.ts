import { beforeEach, describe, expect, it } from 'vitest';
import { createActorMovement, rngForRolls, questStatus } from '@tiny-realms/engine';
import { isAwaitingChoice } from '../game/dialogue/dialogue';
import { getInteractable, type InteractableId } from '../game/interactables';
import { screenShown, useGameStore } from './gameStore';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();

function talkTo(id: InteractableId) {
  game().closeDialogue();
  const object = getInteractable(id);
  useGameStore.setState({
    player: createActorMovement({
      x: object.position.x + object.interactionRange - 0.3,
      z: object.position.z,
    }),
  });
  game().interact();
  readOn();
}

/** Past the dice panel and through the lines, to the replies or the end of the talk. */
function readOn() {
  for (let i = 0; i < 12; i += 1) {
    game().skipRolls();
    const { dialogue } = game();
    if (!dialogue || isAwaitingChoice(dialogue)) return;
    game().advanceDialogue();
  }
}

function choose(prefix: string, d20?: number) {
  const index = game().dialogue?.choices.findIndex((c) => c.label.startsWith(prefix)) ?? -1;
  expect(index, prefix).toBeGreaterThanOrEqual(0);
  if (d20 !== undefined) useGameStore.setState({ rng: rngForRolls([{ sides: 20, value: d20 }]) });
  game().chooseOption(index);
  readOn();
}

/** Plays the whole quest the peaceful way and reads the ranger's last words. */
function completeQuest() {
  talkTo('ranger');
  choose('I will help you');
  talkTo('goblin');
  choose('Try to persuade', 20);
  game().closeDialogue();
  talkTo('ranger');
  choose('Here is your amulet');
  game().closeDialogue();
}

describe('title screen', () => {
  beforeEach(() => {
    useGameStore.setState({ ...initialState, started: false }, true);
  });

  it('opens the adventure and keeps the hero still', () => {
    expect(screenShown(game())).toBe('title');
    const before = game().player.position;
    game().movePlayer({ x: 1, z: 0 }, 0.5);
    expect(game().player.position).toEqual(before);
  });

  it('starts the adventure on E, and never comes back', () => {
    game().interact();
    expect(screenShown(game())).toBeNull();
    // E now talks to the world again instead of the screen.
    game().restart();
    expect(screenShown(game())).toBeNull();
  });
});

describe('quest-complete screen', () => {
  beforeEach(() => {
    useGameStore.setState(initialState, true);
  });

  it('shows once the ranger has the amulet and the talk is over', () => {
    completeQuest();
    expect(questStatus(game().rules, 'lost_amulet')).toBe('completed');
    expect(screenShown(game())).toBe('ending');
    const before = game().player.position;
    game().movePlayer({ x: 1, z: 0 }, 0.5);
    expect(game().player.position).toEqual(before);
  });

  it('waits for the last words of the ranger', () => {
    talkTo('ranger');
    choose('I will help you');
    talkTo('goblin');
    choose('Try to persuade', 20);
    game().closeDialogue();
    talkTo('ranger');
    choose('Here is your amulet');
    expect(game().dialogue).not.toBeNull();
    expect(screenShown(game())).toBeNull();
  });

  it('lets the hero stay in the forest, for good', () => {
    completeQuest();
    game().chooseOption(0);
    expect(screenShown(game())).toBeNull();
    talkTo('ranger');
    game().closeDialogue();
    expect(screenShown(game())).toBeNull();
  });

  it('starts a new adventure straight in the forest', () => {
    completeQuest();
    game().chooseOption(1);
    expect(questStatus(game().rules, 'lost_amulet')).toBe('available');
    expect(screenShown(game())).toBeNull();
  });
});
