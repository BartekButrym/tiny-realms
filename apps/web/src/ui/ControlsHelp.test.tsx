import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../store/gameStore';
import { ControlsButton, ControlsHelp } from './ControlsHelp';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();

describe('ControlsHelp', () => {
  beforeEach(() => useGameStore.setState(initialState, true));

  it('lists every key of the expansion', () => {
    render(<ControlsHelp />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    act(() => game().toggleHelp());
    const keys = screen.getAllByRole('term').map((term) => term.textContent);
    expect(keys).toEqual(expect.arrayContaining(['Shift', 'M', 'J', 'C', 'H', 'T', 'G', 'F', '?']));
    act(() => game().closeDialogue());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens with the button over the title screen, which stays until it is closed', () => {
    useGameStore.setState({ started: false });
    render(
      <>
        <ControlsButton />
        <ControlsHelp />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Controls/ }));
    act(() => game().interact());
    act(() => game().chooseOption(0));
    expect(game().started).toBe(false);
    act(() => game().closeDialogue());
    act(() => game().interact());
    expect(game().started).toBe(true);
  });

  it('opens in a fight, which waits', () => {
    act(() => {
      useGameStore.setState({ player: { ...game().player, position: { x: 25.5, z: -21 } } });
      game().passTime(0.1);
    });
    const { rules } = game();
    expect(rules.combat).not.toBeNull();
    game().toggleHelp();
    game().chooseInCombat('1');
    expect(game().rules).toBe(rules);
    game().toggleHelp();
    game().chooseInCombat('1');
    expect(game().rules).not.toBe(rules);
  });
});
