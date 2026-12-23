import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rngForRolls } from '@tiny-realms/engine';
import { withMiraFollowing } from '../test/companion';
import { useGameStore } from '../store/gameStore';
import { COMPANION_LINE_MS, CompanionLine } from './CompanionLine';

const initialState = useGameStore.getState();
const game = () => useGameStore.getState();
const line = () => screen.queryByRole('status');

describe('CompanionLine', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    const rules = withMiraFollowing();
    const hurt = { ...rules, player: { ...rules.player, hp: { current: 5, max: 22 } } };
    useGameStore.setState({ ...initialState, started: true, rules: hurt, shownRules: hurt }, true);
    render(<CompanionLine />);
  });
  afterEach(() => vi.useRealTimers());

  const heal = (natural: number, ...dice: number[]) =>
    act(() => {
      useGameStore.setState({
        rng: rngForRolls([
          { sides: 20, value: natural },
          ...dice.map((value) => ({ sides: 6, value })),
        ]),
      });
      game().healByCompanion();
    });

  it('shows what she says about the healing, once the dice have been seen, for a while', () => {
    heal(15, 4);
    expect(line()).toBeNull();
    act(() => game().skipRolls());
    expect(line()).toHaveTextContent('Mira');
    act(() => vi.advanceTimersByTime(COMPANION_LINE_MS));
    expect(line()).toBeNull();
  });

  it('says something else when it fails', () => {
    heal(15, 4);
    act(() => game().skipRolls());
    const praise = line()?.textContent;
    heal(2);
    act(() => game().skipRolls());
    expect(line()?.textContent).not.toBe(praise);
  });

  it('gives way to a conversation', () => {
    heal(2);
    act(() => game().skipRolls());
    act(() => game().talkToCompanion());
    expect(line()).toBeNull();
  });

  it('names the Game Master next to its words, and only there', () => {
    act(() =>
      useGameStore.setState({ companionLine: { id: 901, text: 'Mud!', byGameMaster: true } }),
    );
    expect(line()).toHaveTextContent('Mira Mud! Game Master');
    act(() => useGameStore.setState({ companionLine: { id: 902, text: 'Mud!' } }));
    expect(line()).not.toHaveTextContent('Game Master');
  });
});
