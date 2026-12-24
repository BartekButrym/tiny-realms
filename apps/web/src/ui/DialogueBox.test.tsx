import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { questStatus } from '@tiny-realms/engine';
import { conversationFor } from '../game/dialogue/conversations';
import { startDialogue } from '../game/dialogue/dialogue';
import type { ConversationId } from '../game/interactables';
import { useGameStore } from '../store/gameStore';
import { DialogueBox } from './DialogueBox';
import { InteractionPrompt } from './InteractionPrompt';

const initialState = useGameStore.getState();

function openDialogue(id: ConversationId) {
  const { lines, choices } = conversationFor(id, useGameStore.getState().rules);
  act(() => useGameStore.setState({ dialogue: startDialogue(id, lines, choices) }));
  return lines;
}

describe('InteractionPrompt', () => {
  beforeEach(() => useGameStore.setState(initialState, true));

  it('is hidden when nothing is in range', () => {
    render(<InteractionPrompt />);
    expect(screen.queryByTestId('interaction-prompt')).not.toBeInTheDocument();
  });

  it('shows the E key, the action and the object name', () => {
    useGameStore.setState({ nearbyInteractableId: 'ranger' });
    render(<InteractionPrompt />);
    const prompt = screen.getByTestId('interaction-prompt');
    expect(prompt).toHaveTextContent('E');
    expect(prompt).toHaveTextContent('Talk');
    expect(prompt).toHaveTextContent('Tarmen the Ranger');
  });

  it('hides while a dialogue is open', () => {
    useGameStore.setState({ nearbyInteractableId: 'ranger' });
    render(<InteractionPrompt />);
    openDialogue('ranger');
    expect(screen.queryByTestId('interaction-prompt')).not.toBeInTheDocument();
  });
});

describe('DialogueBox', () => {
  beforeEach(() => useGameStore.setState(initialState, true));

  it('renders nothing without a dialogue', () => {
    render(<DialogueBox />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the speaker, the current line and the progress', () => {
    render(<DialogueBox />);
    const lines = openDialogue('ranger');
    const dialog = screen.getByRole('dialog', { name: 'Tarmen the Ranger' });
    expect(dialog).toHaveTextContent(lines[0].text);
    expect(dialog).toHaveTextContent(`1 / ${lines.length}`);
  });

  it('titles narration with the object name', () => {
    render(<DialogueBox />);
    openDialogue('camp_chest');
    expect(screen.getByRole('dialog', { name: 'Old chest' })).toBeInTheDocument();
  });

  it('moves through the lines and then shows numbered replies', () => {
    render(<DialogueBox />);
    const lines = openDialogue('ranger');
    for (let i = 1; i < lines.length; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Continue/ }));
      expect(screen.getByRole('dialog')).toHaveTextContent(lines[i]?.text ?? '');
    }
    const replies = screen.getByRole('list', { name: 'Replies' });
    expect(replies).toHaveTextContent('1 I will help you find the amulet.');
    expect(replies).toHaveTextContent('2 Maybe later.');
    expect(screen.queryByRole('button', { name: /Continue|End/ })).not.toBeInTheDocument();
  });

  it('applies the picked reply through the engine', () => {
    render(<DialogueBox />);
    const lines = openDialogue('ranger');
    for (let i = 1; i < lines.length; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Continue/ }));
    }
    fireEvent.click(screen.getByRole('button', { name: /I will help you/ }));
    expect(questStatus(useGameStore.getState().rules, 'lost_amulet')).toBe('active');
    expect(screen.getByRole('dialog')).toHaveTextContent('Quest "The Lost Amulet"');
  });

  it('closes with the close button', () => {
    render(<DialogueBox />);
    openDialogue('ranger');
    fireEvent.click(screen.getByRole('button', { name: 'Close the conversation' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(useGameStore.getState().dialogue).toBeNull();
  });

  it('shows the Game Master thinking, with a way to skip the wait', () => {
    render(<DialogueBox />);
    act(() =>
      useGameStore.setState({
        dialogue: {
          ...startDialogue('ranger', [{ speaker: 'ranger', text: '…' }]),
          waiting: true,
        },
      }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Tarmen the Ranger' });
    expect(dialog).toHaveTextContent('The Game Master is thinking…');
    fireEvent.click(screen.getByRole('button', { name: /Skip/ }));
    // Without a pending request the static conversation is shown at once.
    expect(screen.getByRole('dialog')).toHaveTextContent('Greetings, traveller.');
  });

  it('names the Game Master next to its words, and only there', () => {
    render(<DialogueBox />);
    const say = (byGameMaster?: true) =>
      act(() =>
        useGameStore.setState({
          dialogue: startDialogue('ranger', [
            { speaker: 'ranger', text: 'Hello!', ...(byGameMaster && { byGameMaster }) },
          ]),
        }),
      );
    say(true);
    expect(screen.getByRole('dialog', { name: 'Tarmen the Ranger' })).toHaveTextContent(
      'Game Master',
    );
    say();
    expect(screen.getByRole('dialog', { name: 'Tarmen the Ranger' })).not.toHaveTextContent(
      'Game Master',
    );
  });
});
