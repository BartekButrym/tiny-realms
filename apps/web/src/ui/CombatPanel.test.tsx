import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { applyAction, createScriptedRng, rngForRolls } from '@tiny-realms/engine';
import { useGameStore } from '../store/gameStore';
import { CombatPanel } from './CombatPanel';
import { DialogueBox } from './DialogueBox';

const initialState = useGameStore.getState();

function startFight() {
  const { rules } = useGameStore.getState();
  const fighting = applyAction(rules, { type: 'start_combat' }, createScriptedRng([])).state;
  act(() =>
    useGameStore.setState({
      rules: fighting,
      shownRules: fighting,
      combatNote: ['Dobywasz broni. Zaczyna się walka!'],
    }),
  );
}

describe('CombatPanel', () => {
  beforeEach(() => useGameStore.setState(initialState, true));

  it('is hidden outside a fight', () => {
    render(<CombatPanel />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows both sides, the round and the actions with their dice', () => {
    render(<CombatPanel />);
    startFight();
    const panel = screen.getByRole('dialog', { name: 'Walka z goblinem' });
    expect(panel).toHaveTextContent('Runda 1');
    expect(panel).toHaveTextContent('Dobywasz broni. Zaczyna się walka!');
    expect(screen.getByRole('meter', { name: 'Punkty życia: Ty' })).toHaveAttribute(
      'aria-valuenow',
      '20',
    );
    expect(screen.getByRole('meter', { name: 'Punkty życia: Goblin' })).toHaveAttribute(
      'aria-valuenow',
      '9',
    );
    const actions = screen.getByRole('list', { name: 'Akcje' });
    expect(actions).toHaveTextContent('1Atakk20 +2 przeciw KP 12 · obrażenia k6 +2');
    expect(actions).toHaveTextContent('2UcieczkaZręczność, ST 10');
  });

  it('attacks through the engine, then waits for the dice panel', () => {
    render(<CombatPanel />);
    startFight();
    act(() =>
      useGameStore.setState({
        rng: rngForRolls([
          { sides: 20, value: 2 },
          { sides: 20, value: 2 },
        ]),
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: /Atak/ }));
    // Both attacks missed, but the panel only comes back once the rolls have been seen.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    act(() => useGameStore.getState().skipRolls());
    expect(screen.getByRole('dialog')).toHaveTextContent('Runda 2');
  });

  it('shows the victory and leads back to the forest', () => {
    render(<CombatPanel />);
    startFight();
    act(() =>
      useGameStore.setState({
        rng: rngForRolls([
          { sides: 20, value: 20 },
          { sides: 6, value: 6 },
          { sides: 6, value: 6 },
        ]),
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: /Atak/ }));
    act(() => useGameStore.getState().skipRolls());
    const panel = screen.getByRole('dialog', { name: 'Zwycięstwo!' });
    expect(panel).toHaveTextContent('Goblin pada pokonany.');
    expect(screen.getByRole('meter', { name: 'Punkty życia: Goblin' })).toHaveAttribute(
      'aria-valuenow',
      '0',
    );
    fireEvent.click(screen.getByRole('button', { name: /Dalej/ }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('takes the dialogue’s place', () => {
    render(
      <>
        <DialogueBox />
        <CombatPanel />
      </>,
    );
    startFight();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Zamknij rozmowę' })).not.toBeInTheDocument();
  });
});
