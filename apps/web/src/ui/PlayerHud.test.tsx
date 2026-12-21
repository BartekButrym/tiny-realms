import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { rngForRolls } from '@tiny-realms/engine';
import { useGameStore } from '../store/gameStore';
import { EventLog } from './EventLog';
import { PlayerHud } from './PlayerHud';

const initialState = useGameStore.getState();

function setPlayer(patch: Partial<ReturnType<typeof useGameStore.getState>['rules']['player']>) {
  const { rules } = useGameStore.getState();
  const next = { ...rules, player: { ...rules.player, ...patch } };
  useGameStore.setState({ rules: next, shownRules: next });
}

describe('PlayerHud', () => {
  beforeEach(() => useGameStore.setState(initialState, true));

  it('shows the hero at the start of the adventure', () => {
    render(<PlayerHud />);
    expect(screen.getByRole('meter', { name: 'Punkty życia' })).toHaveAttribute(
      'aria-valuenow',
      '20',
    );
    const hud = screen.getByRole('region', { name: 'Bohater' });
    expect(hud).toHaveTextContent('20/20');
    expect(hud).toHaveTextContent('0 monet');
    expect(hud).toHaveTextContent('Pusto');
    expect(hud).toHaveTextContent('Porozmawiaj z leśniczym przy obozie.');
  });

  it('lists the inventory and coins', () => {
    setPlayer({
      coins: 3,
      inventory: [
        { id: 'herbs', quantity: 2 },
        { id: 'ranger_amulet', quantity: 1 },
      ],
    });
    render(<PlayerHud />);
    const hud = screen.getByRole('region', { name: 'Bohater' });
    expect(hud).toHaveTextContent('3 monety');
    expect(hud).toHaveTextContent('Zioła ×2');
    expect(hud).toHaveTextContent('Amulet leśniczego ×1');
  });

  it('offers the potion only when it would heal', () => {
    setPlayer({ inventory: [{ id: 'health_potion', quantity: 1 }] });
    const { rerender } = render(<PlayerHud />);
    expect(screen.getByRole('button', { name: 'Użyj' })).toBeDisabled();

    setPlayer({ hp: { current: 8, max: 20 } });
    useGameStore.setState({ rng: rngForRolls([{ sides: 6, value: 3 }]) });
    rerender(<PlayerHud />);
    fireEvent.click(screen.getByRole('button', { name: 'Użyj' }));
    expect(useGameStore.getState().rules.player.hp.current).toBe(13);
    // The HUD waits for the dice panel.
    expect(screen.getByRole('region', { name: 'Bohater' })).toHaveTextContent('8/20');
    expect(screen.getByRole('button', { name: 'Użyj' })).toBeDisabled();
    act(() => useGameStore.getState().skipRolls());
    expect(screen.getByRole('region', { name: 'Bohater' })).toHaveTextContent('13/20');
  });
});

describe('EventLog', () => {
  beforeEach(() => useGameStore.setState(initialState, true));

  it('is hidden until something happens', () => {
    render(<EventLog />);
    expect(screen.queryByRole('region', { name: 'Dziennik zdarzeń' })).not.toBeInTheDocument();
  });

  it('shows the latest events', () => {
    useGameStore.setState({ eventLog: [{ id: 1, text: 'Zdobywasz 3 monety.' }] });
    render(<EventLog />);
    expect(screen.getByRole('region', { name: 'Dziennik zdarzeń' })).toHaveTextContent(
      'Zdobywasz 3 monety.',
    );
  });
});
