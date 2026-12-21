import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { startDialogue } from '../game/dialogue/dialogue';
import { DIALOGUE_SCRIPTS } from '../game/dialogue/scripts';
import { useGameStore } from '../store/gameStore';
import { DialogueBox } from './DialogueBox';
import { InteractionPrompt } from './InteractionPrompt';

const initialState = useGameStore.getState();

function openDialogue(id: 'ranger' | 'camp_chest') {
  act(() => useGameStore.setState({ dialogue: startDialogue(id, DIALOGUE_SCRIPTS[id]) }));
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
    openDialogue('ranger');
    const dialog = screen.getByRole('dialog', { name: 'Leśniczy' });
    expect(dialog).toHaveTextContent(DIALOGUE_SCRIPTS.ranger[0].text);
    expect(dialog).toHaveTextContent(`1 / ${DIALOGUE_SCRIPTS.ranger.length}`);
  });

  it('titles narration with the object name', () => {
    render(<DialogueBox />);
    openDialogue('camp_chest');
    expect(screen.getByRole('dialog', { name: 'Stara skrzynia' })).toBeInTheDocument();
  });

  it('moves to the next line with the button and ends with "Zakończ"', () => {
    render(<DialogueBox />);
    openDialogue('ranger');
    const lines = DIALOGUE_SCRIPTS.ranger;
    for (let i = 1; i < lines.length; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Dalej/ }));
      expect(screen.getByRole('dialog')).toHaveTextContent(lines[i]?.text ?? '');
    }
    fireEvent.click(screen.getByRole('button', { name: /Zakończ/ }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes with the close button', () => {
    render(<DialogueBox />);
    openDialogue('ranger');
    fireEvent.click(screen.getByRole('button', { name: 'Zamknij rozmowę' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(useGameStore.getState().dialogue).toBeNull();
  });
});
