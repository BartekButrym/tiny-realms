import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from '../store/gameStore';
import { HINT_MS, Hint } from './Hint';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();

describe('Hint', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    useGameStore.setState(initialState, true);
  });
  afterEach(() => vi.useRealTimers());

  it('appears once, also after the page is opened again', () => {
    const { unmount } = render(<Hint />);
    expect(screen.getByRole('status')).toHaveTextContent(/hold Shift to run/);
    act(() => vi.advanceTimersByTime(HINT_MS));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    unmount();
    render(<Hint />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('waits for the title screen and gives way to a panel', () => {
    useGameStore.setState({ started: false });
    render(<Hint />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    act(() => game().startAdventure());
    expect(screen.getByRole('status')).toBeInTheDocument();
    act(() => game().toggleMap());
    act(() => vi.advanceTimersByTime(HINT_MS));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    act(() => game().toggleMap());
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});
