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
      combatNote: ['You draw your weapon. The fight begins!'],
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
    const panel = screen.getByRole('dialog', { name: 'Fight with the goblin' });
    expect(panel).toHaveTextContent('Runda 1');
    expect(panel).toHaveTextContent('You draw your weapon. The fight begins!');
    expect(screen.getByRole('meter', { name: 'Hit points: You' })).toHaveAttribute(
      'aria-valuenow',
      '20',
    );
    expect(screen.getByRole('meter', { name: 'Hit points: Goblin' })).toHaveAttribute(
      'aria-valuenow',
      '9',
    );
    const actions = screen.getByRole('list', { name: 'Actions' });
    expect(actions).toHaveTextContent('1Attackd20 +2 against AC 12 · damage d6 +2');
    expect(actions).toHaveTextContent('2FleeDexterity, DC 10');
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
    fireEvent.click(screen.getByRole('button', { name: /Attack/ }));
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
    fireEvent.click(screen.getByRole('button', { name: /Attack/ }));
    act(() => useGameStore.getState().skipRolls());
    const panel = screen.getByRole('dialog', { name: 'Victory!' });
    expect(panel).toHaveTextContent('The goblin falls, defeated.');
    expect(screen.getByRole('meter', { name: 'Hit points: Goblin' })).toHaveAttribute(
      'aria-valuenow',
      '0',
    );
    fireEvent.click(screen.getByRole('button', { name: /Continue/ }));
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
    expect(
      screen.queryByRole('button', { name: 'Close the conversation' }),
    ).not.toBeInTheDocument();
  });
});
