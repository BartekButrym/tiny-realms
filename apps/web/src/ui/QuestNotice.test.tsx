import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameEvent, QuestStatus } from '@tiny-realms/engine';
import { useGameStore } from '../store/gameStore';
import { QuestNotice } from './QuestNotice';
import { BANNER_MS } from './RegionBanner';

const initialState = useGameStore.getState();
let id = 1000;
const show = (to: QuestStatus) => {
  const event: GameEvent = {
    type: 'quest_status_changed',
    questId: 'lost_amulet',
    from: 'active',
    to,
  };
  act(() => useGameStore.setState({ shownEvents: { id: (id += 1), events: [event] } }));
};
const notice = () => screen.queryByRole('status');

describe('QuestNotice', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useGameStore.setState(initialState, true);
  });
  afterEach(() => vi.useRealTimers());

  it('names a completed quest for a moment', () => {
    render(<QuestNotice finalQuest="another_quest" />);
    show('ready_to_turn_in');
    expect(notice()).not.toBeInTheDocument();
    show('completed');
    expect(notice()).toHaveTextContent('Quest completed');
    expect(notice()).toHaveTextContent('The Lost Amulet');
    act(() => vi.advanceTimersByTime(BANNER_MS));
    expect(notice()).not.toBeInTheDocument();
  });

  it('leaves the final quest to the ending screen', () => {
    render(<QuestNotice />);
    show('completed');
    expect(notice()).not.toBeInTheDocument();
  });
});
