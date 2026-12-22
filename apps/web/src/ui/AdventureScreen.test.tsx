import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { questState } from '@tiny-realms/engine';
import { useGameStore } from '../store/gameStore';
import { beforeTheEnding } from '../test/quests';
import { AdventureScreen } from './AdventureScreen';

const initialState = useGameStore.getState();

describe('AdventureScreen', () => {
  beforeEach(() => {
    useGameStore.setState(initialState, true);
  });

  it('shows the story and starts the adventure', () => {
    useGameStore.setState({ started: false });
    render(<AdventureScreen />);
    expect(screen.getByRole('heading', { name: 'Tiny Realms' })).toBeInTheDocument();
    expect(screen.getByText(/lost a family amulet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Start the adventure/ }));
    expect(useGameStore.getState().started).toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sums up the completed quest', () => {
    const rules = beforeTheEnding();
    const silent_mine = { ...questState(rules, 'silent_mine'), status: 'completed' as const };
    const completed = { ...rules, quests: { ...rules.quests, silent_mine } };
    useGameStore.setState({ rules: completed, shownRules: completed });
    render(<AdventureScreen />);
    expect(screen.getByRole('heading', { name: /Quest completed/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Keep exploring/ }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows nothing while playing', () => {
    render(<AdventureScreen />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
