import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveAbilityCheck, resolveD20 } from '@tiny-realms/engine';
import { rollsFromEvents } from '../game/dice/rollDisplay';
import { startDialogue } from '../game/dialogue/dialogue';
import { useGameStore } from '../store/gameStore';
import { DialogueBox } from './DialogueBox';
import { DiceRollPanel, ROLL_ANIMATION_MS } from './DiceRollPanel';

const initialState = useGameStore.getState();
const stats = { strength: 2, dexterity: 2, charisma: 1, constitution: 2 };

function queueRolls() {
  const rolls = rollsFromEvents([
    {
      type: 'ability_check',
      purpose: 'persuade_goblin',
      check: resolveAbilityCheck(14, stats, 'charisma', 12),
    },
    {
      type: 'attack',
      attack: {
        attackerId: 'goblin',
        targetId: 'player',
        roll: resolveD20(4, [{ source: 'goblin_attack', value: 3 }], 12),
        outcome: 'miss',
        damage: null,
        targetHp: { current: 20, max: 20 },
      },
    },
  ]).map((roll, index) => ({ ...roll, id: index + 1 }));
  act(() => useGameStore.setState({ pendingRolls: rolls, rollPhase: 'rolling' }));
}

describe('DiceRollPanel', () => {
  beforeEach(() => {
    useGameStore.setState(initialState, true);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders nothing without rolls', () => {
    render(<DiceRollPanel />);
    expect(screen.queryByTestId('dice-panel')).not.toBeInTheDocument();
  });

  it('shows what is rolled and the stake while the die tumbles', () => {
    render(<DiceRollPanel />);
    queueRolls();
    const panel = screen.getByRole('dialog', { name: 'Persuasion' });
    expect(panel).toHaveTextContent('Charisma, DC 12');
    expect(panel).toHaveTextContent('Rolling…');
    expect(panel).not.toHaveTextContent('Success');
    expect(panel).toHaveTextContent('1 more roll');
  });

  it('shows the face, the sum and the verdict when the animation ends', () => {
    render(<DiceRollPanel />);
    queueRolls();
    act(() => vi.advanceTimersByTime(ROLL_ANIMATION_MS));
    const panel = screen.getByRole('dialog', { name: 'Persuasion' });
    expect(screen.getByLabelText('d20: 14')).toBeInTheDocument();
    expect(panel).toHaveTextContent('14 +1 (Charisma) = 15 against DC 12');
    expect(panel).toHaveTextContent('Success');
    expect(panel).toHaveClass('dice-panel--success');
  });

  it('reveals at once on click, then moves on to the next roll', () => {
    render(<DiceRollPanel />);
    queueRolls();
    fireEvent.click(screen.getByRole('button', { name: /Show result/ }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Success');
    fireEvent.click(screen.getByRole('button', { name: /Next roll/ }));
    expect(screen.getByRole('dialog', { name: "Goblin's attack" })).toHaveTextContent(
      'against AC 12',
    );
    act(() => vi.advanceTimersByTime(ROLL_ANIMATION_MS));
    expect(screen.getByRole('dialog')).toHaveTextContent('Miss');
    expect(screen.getByRole('dialog')).toHaveClass('dice-panel--success');
    fireEvent.click(screen.getByRole('button', { name: /Continue/ }));
    expect(screen.queryByTestId('dice-panel')).not.toBeInTheDocument();
  });

  it('hides the dialogue until the rolls have been seen', () => {
    useGameStore.setState({
      dialogue: startDialogue('goblin', [{ speaker: 'goblin', text: 'Grr.' }]),
    });
    render(
      <>
        <DialogueBox />
        <DiceRollPanel />
      </>,
    );
    queueRolls();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    act(() => useGameStore.getState().skipRolls());
    expect(screen.getByRole('dialog', { name: 'Goblin' })).toHaveTextContent('Grr.');
  });
});
