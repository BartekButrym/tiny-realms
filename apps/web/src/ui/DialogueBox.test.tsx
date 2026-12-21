import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { conversationFor } from '../game/dialogue/conversations';
import { startDialogue } from '../game/dialogue/dialogue';
import type { InteractableId } from '../game/interactables';
import { useGameStore } from '../store/gameStore';
import { DialogueBox } from './DialogueBox';
import { InteractionPrompt } from './InteractionPrompt';

const initialState = useGameStore.getState();

function openDialogue(id: InteractableId) {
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
    expect(prompt).toHaveTextContent('Rozmawiaj');
    expect(prompt).toHaveTextContent('Leśniczy');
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
    const dialog = screen.getByRole('dialog', { name: 'Leśniczy' });
    expect(dialog).toHaveTextContent(lines[0].text);
    expect(dialog).toHaveTextContent(`1 / ${lines.length}`);
  });

  it('titles narration with the object name', () => {
    render(<DialogueBox />);
    openDialogue('camp_chest');
    expect(screen.getByRole('dialog', { name: 'Stara skrzynia' })).toBeInTheDocument();
  });

  it('moves through the lines and then shows numbered replies', () => {
    render(<DialogueBox />);
    const lines = openDialogue('ranger');
    for (let i = 1; i < lines.length; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Dalej/ }));
      expect(screen.getByRole('dialog')).toHaveTextContent(lines[i]?.text ?? '');
    }
    const replies = screen.getByRole('list', { name: 'Odpowiedzi' });
    expect(replies).toHaveTextContent('1 Pomogę ci odnaleźć amulet.');
    expect(replies).toHaveTextContent('2 Może później.');
    expect(screen.queryByRole('button', { name: /Dalej|Zakończ/ })).not.toBeInTheDocument();
  });

  it('applies the picked reply through the engine', () => {
    render(<DialogueBox />);
    const lines = openDialogue('ranger');
    for (let i = 1; i < lines.length; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Dalej/ }));
    }
    fireEvent.click(screen.getByRole('button', { name: /Pomogę ci/ }));
    expect(useGameStore.getState().rules.quest.status).toBe('active');
    expect(screen.getByRole('dialog')).toHaveTextContent('Quest „Zaginiony amulet”');
  });

  it('closes with the close button', () => {
    render(<DialogueBox />);
    openDialogue('ranger');
    fireEvent.click(screen.getByRole('button', { name: 'Zamknij rozmowę' }));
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
    const dialog = screen.getByRole('dialog', { name: 'Leśniczy' });
    expect(dialog).toHaveTextContent('Mistrz Gry się zastanawia…');
    fireEvent.click(screen.getByRole('button', { name: /Pomiń/ }));
    // Without a pending request the static conversation is shown at once.
    expect(screen.getByRole('dialog')).toHaveTextContent('Witaj, wędrowcze.');
  });

  it('marks lines written by the AI', () => {
    render(<DialogueBox />);
    act(() =>
      useGameStore.setState({
        dialogue: startDialogue('ranger', [{ speaker: 'ranger', text: 'Witaj!', ai: true }]),
      }),
    );
    expect(screen.getByTitle('Kwestię napisał Mistrz Gry (AI)')).toHaveTextContent('AI');
  });
});
