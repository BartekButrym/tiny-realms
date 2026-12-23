import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { rngForRolls } from '@tiny-realms/engine';
import { useGameStore } from '../store/gameStore';
import { withMiraFollowing, withMiraRescued } from '../test/companion';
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
    expect(screen.getByRole('meter', { name: 'Hit points' })).toHaveAttribute(
      'aria-valuenow',
      '20',
    );
    const hud = screen.getByRole('region', { name: 'Hero' });
    expect(hud).toHaveTextContent('20/20');
    expect(hud).toHaveTextContent('0 coins');
    expect(hud).toHaveTextContent('Empty');
    expect(hud).toHaveTextContent('Talk to the ranger at the camp.');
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
    const hud = screen.getByRole('region', { name: 'Hero' });
    expect(hud).toHaveTextContent('3 coins');
    expect(hud).toHaveTextContent('Herbs ×2');
    expect(hud).toHaveTextContent("Ranger's amulet ×1");
  });

  it('offers the potion only when it would heal', () => {
    setPlayer({ inventory: [{ id: 'health_potion', quantity: 1 }] });
    const { rerender } = render(<PlayerHud />);
    expect(screen.getByRole('button', { name: 'Use' })).toBeDisabled();

    setPlayer({ hp: { current: 8, max: 20 } });
    useGameStore.setState({ rng: rngForRolls([{ sides: 6, value: 3 }]) });
    rerender(<PlayerHud />);
    fireEvent.click(screen.getByRole('button', { name: 'Use' }));
    expect(useGameStore.getState().rules.player.hp.current).toBe(13);
    // The HUD waits for the dice panel.
    expect(screen.getByRole('region', { name: 'Hero' })).toHaveTextContent('8/20');
    expect(screen.getByRole('button', { name: 'Use' })).toBeDisabled();
    act(() => useGameStore.getState().skipRolls());
    expect(screen.getByRole('region', { name: 'Hero' })).toHaveTextContent('13/20');
  });
});

describe('EventLog', () => {
  beforeEach(() => useGameStore.setState(initialState, true));

  it('is hidden until something happens', () => {
    render(<EventLog />);
    expect(screen.queryByRole('region', { name: 'Event log' })).not.toBeInTheDocument();
  });

  it('shows the latest events', () => {
    useGameStore.setState({ eventLog: [{ id: 1, text: 'You get 3 coins.' }] });
    render(<EventLog />);
    expect(screen.getByRole('region', { name: 'Event log' })).toHaveTextContent('You get 3 coins.');
  });
});

describe('Mira in the HUD', () => {
  beforeEach(() => useGameStore.setState(initialState, true));
  const show = (rules: ReturnType<typeof withMiraFollowing>) => {
    useGameStore.setState({ started: true, rules, shownRules: rules });
    render(<PlayerHud />);
  };

  it('is there with her HP and a way to talk to her while she follows', () => {
    show(withMiraFollowing(undefined, { hp: { current: 9, max: 16 } }));
    expect(screen.getByRole('meter', { name: 'Hit points: Mira' })).toHaveAttribute(
      'aria-valuenow',
      '9',
    );
    fireEvent.click(screen.getByRole('button', { name: /Talk/ }));
    expect(useGameStore.getState().dialogue?.objectId).toBe('mira');
  });

  it('is not there while she waits at the inn', () => {
    show(withMiraRescued());
    expect(screen.queryByRole('meter', { name: 'Hit points: Mira' })).toBeNull();
  });
});
