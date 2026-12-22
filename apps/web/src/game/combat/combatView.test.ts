import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialGameState,
  createScriptedRng,
  type CombatState,
  type GameState,
} from '@tiny-realms/engine';
import { withEnemyHp } from '../../test/enemies';
import { combatChoices, combatantCards, fightTitle, turnOrder } from './combatView';

const start = createInitialGameState();
const fight = (encounterId: string, state = start) =>
  applyAction(state, { type: 'start_combat', encounterId }, createScriptedRng([])).state;
const combatOf = (state: GameState): CombatState => {
  if (!state.combat) throw new Error('No fight');
  return state.combat;
};
const effects = (state: GameState, result: Parameters<typeof combatChoices>[1]) =>
  combatChoices(state, result).map((choice) =>
    choice.effect.type === 'action' ? choice.effect.action.type : choice.effect.type,
  );

const goblin = fight('goblin');
const crabs = fight('lake_crabs');

describe('combatChoices', () => {
  it('offers attack and flee with their dice while fighting', () => {
    expect(combatChoices(goblin, null)).toEqual([
      {
        key: '1',
        label: 'Attack the goblin',
        detail: 'd20 +2 · damage d6 +2',
        available: true,
        effect: { type: 'action', action: { type: 'attack', targetId: 'goblin' } },
      },
      {
        key: 'F',
        label: 'Flee',
        detail: 'Dexterity, DC 10',
        available: true,
        effect: { type: 'action', action: { type: 'flee' } },
      },
    ]);
  });

  it('has a key for every enemy, which does not move when another one falls', () => {
    const keys = (state: GameState) =>
      combatChoices(state, null).map(({ key, label, available }) => [key, label, available]);
    expect(keys(crabs)).toEqual([
      ['1', 'Attack crab 1', true],
      ['2', 'Attack crab 2', true],
      ['F', 'Flee', true],
    ]);
    expect(keys(withEnemyHp(crabs, 'lake_crab_1', 0))).toEqual([
      ['1', 'Attack crab 1', false],
      ['2', 'Attack crab 2', true],
      ['F', 'Flee', true],
    ]);
  });

  it('offers nothing to do outside a fight', () => {
    expect(combatChoices(start, null)).toEqual([]);
  });

  it('leads out of a victory or an escape', () => {
    expect(effects(start, 'victory')).toEqual(['dismiss']);
    expect(effects(start, 'fled')).toEqual(['dismiss']);
  });

  it('offers only to wake up after a defeat', () => {
    expect(effects(goblin, 'defeat')).toEqual(['wake_up']);
    expect(combatChoices(goblin, 'defeat')[0]?.detail).toBe(
      'by the campfire, with half of your health',
    );
  });
});

describe('the sides of a fight', () => {
  it('shows the hero and every enemy with HP and armour class', () => {
    expect(combatantCards(goblin, combatOf(goblin))).toEqual({
      party: [{ id: 'player', name: 'You', hp: { current: 20, max: 20 }, armorClass: 12 }],
      enemies: [{ id: 'goblin', name: 'Goblin', hp: { current: 9, max: 9 }, armorClass: 12 }],
    });
    const { enemies } = combatantCards(crabs, combatOf(crabs));
    expect(enemies.map(({ name }) => name)).toEqual(['Crab 1', 'Crab 2']);
  });

  it('has the order of the turns, the fallen included', () => {
    const state = withEnemyHp(crabs, 'lake_crab_1', 0);
    expect(turnOrder(state, combatOf(state)).map(({ name, state: s }) => [name, s])).toEqual([
      ['You', 'now'],
      ['Crab 1', 'down'],
      ['Crab 2', 'waits'],
    ]);
  });

  it('has a title that says who is fought', () => {
    expect(fightTitle(combatOf(goblin))).toBe('Fight with the goblin');
    expect(fightTitle(combatOf(crabs))).toBe('Fight with 2 crabs');
    expect(fightTitle(combatOf(fight('ridge_bats')))).toBe('Fight with a skull and 2 bats');
  });
});
