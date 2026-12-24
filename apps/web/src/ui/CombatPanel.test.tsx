import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { applyAction, createScriptedRng, rngForRolls } from '@tiny-realms/engine';
import { useGameStore } from '../store/gameStore';
import { withMiraFollowing } from '../test/companion';
import { CombatPanel } from './CombatPanel';
import { DialogueBox } from './DialogueBox';

const initialState = useGameStore.getState();

function startFight(encounterId = 'goblin') {
  const { rules } = useGameStore.getState();
  const start = { type: 'start_combat', encounterId } as const;
  const fighting = applyAction(rules, start, createScriptedRng([])).state;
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
    expect(panel).toHaveTextContent('Round 1');
    expect(panel).toHaveTextContent('You draw your weapon. The fight begins!');
    expect(screen.getByRole('meter', { name: 'Hit points: You' })).toHaveAttribute(
      'aria-valuenow',
      '20',
    );
    expect(screen.getByRole('meter', { name: 'Hit points: Snibrik' })).toHaveAttribute(
      'aria-valuenow',
      '9',
    );
    expect(screen.getByRole('button', { name: /Attack/ })).toHaveTextContent(
      '1Attack Snibrikd20 +2 · damage d6 +2',
    );
    expect(screen.getByRole('button', { name: /Flee/ })).toHaveTextContent('FFleeDexterity, DC 10');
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
    expect(screen.getByRole('dialog')).toHaveTextContent('Round 2');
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
    expect(panel).toHaveTextContent('Snibrik falls, defeated.');
    expect(screen.getByRole('meter', { name: 'Hit points: Snibrik' })).toHaveAttribute(
      'aria-valuenow',
      '0',
    );
    fireEvent.click(screen.getByRole('button', { name: /Continue/ }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('has a card for every enemy and attacks the one that is clicked', () => {
    render(<CombatPanel />);
    startFight('lake_crabs');
    const order = () =>
      within(screen.getByRole('list', { name: 'Turn order' }))
        .getAllByRole('listitem')
        .map((entry) => entry.textContent);
    expect(screen.getByRole('dialog', { name: 'Fight with 2 crabs' })).toBeInTheDocument();
    expect(order()).toEqual(['You', 'Klakmor', 'Skorpin']);
    expect(screen.getByText('You', { selector: '[aria-current=step]' })).toBeInTheDocument();
    const rng = rngForRolls([
      { sides: 20, value: 15 },
      { sides: 6, value: 6 },
      { sides: 20, value: 2 },
    ]);
    act(() => useGameStore.setState({ rng }));
    fireEvent.click(screen.getByRole('button', { name: /Attack Skorpin/ }));
    act(() => useGameStore.getState().skipRolls());
    const hp = (name: string) => screen.getByRole('meter', { name: `Hit points: ${name}` });
    expect(hp('Klakmor')).toHaveAttribute('aria-valuenow', '7');
    expect(hp('Skorpin')).toHaveAttribute('aria-valuenow', '0');
    // The fight goes on with the one that is left.
    expect(screen.getByRole('dialog')).toHaveTextContent('Skorpin falls, defeated.');
    expect(screen.queryByRole('button', { name: /Attack Skorpin/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Attack Klakmor/ })).toBeInTheDocument();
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

describe("Mira's turn on the combat panel", () => {
  beforeEach(() => {
    useGameStore.setState(initialState, true);
    const rules = withMiraFollowing();
    const player = { ...rules.player, hp: { current: 10, max: 22 } };
    useGameStore.setState({ rules: { ...rules, player } });
    render(<CombatPanel />);
    startFight('lake_crabs');
  });
  const scripted = (...rolls: readonly (readonly [number, number])[]) =>
    act(() =>
      useGameStore.setState({
        rng: rngForRolls(rolls.map(([sides, value]) => ({ sides, value }))),
      }),
    );
  const click = (name: RegExp) => {
    fireEvent.click(screen.getByRole('button', { name }));
    act(() => useGameStore.getState().skipRolls());
  };

  it('has her card, and says whose turn it is', () => {
    const panel = screen.getByRole('dialog');
    expect(screen.getByRole('meter', { name: 'Hit points: Mira' })).toBeInTheDocument();
    expect(panel).toHaveTextContent('Round 1 · Your turn');
    expect(screen.queryByRole('button', { name: /Guard/ })).not.toBeInTheDocument();
    scripted([20, 2]);
    click(/Attack Klakmor/);
    expect(panel).toBeTruthy();
    expect(screen.getByRole('dialog')).toHaveTextContent("Round 1 · Mira's turn");
    expect(screen.queryByRole('button', { name: /Flee/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Guard/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Heal/ })).toBeEnabled();
  });

  it('heals from the panel, and cannot at full health', () => {
    scripted([20, 2]);
    click(/Attack Klakmor/);
    scripted([20, 20], [6, 6], [6, 6], [2, 2], [20, 2], [2, 2], [20, 2]);
    click(/Heal/);
    expect(screen.getByRole('meter', { name: 'Hit points: You' })).toHaveAttribute(
      'aria-valuenow',
      '22',
    );
    scripted([20, 2]);
    click(/Attack Klakmor/);
    expect(screen.getByRole('button', { name: /Heal/ })).toBeDisabled();
  });
});
