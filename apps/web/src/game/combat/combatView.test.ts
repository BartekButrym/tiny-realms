import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialGameState,
  createScriptedRng,
  type CombatState,
  type GameState,
} from '@tiny-realms/engine';
import { withMiraFollowing } from '../../test/companion';
import { withEnemyHp } from '../../test/enemies';
import { combatChoices, combatantCards, fightTitle, isNamedInFight, turnOrder } from './combatView';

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
        label: 'Attack Snibrik',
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
      ['1', 'Attack Klakmor', true],
      ['2', 'Attack Skorpin', true],
      ['F', 'Flee', true],
    ]);
    expect(keys(withEnemyHp(crabs, 'lake_crab_1', 0))).toEqual([
      ['1', 'Attack Klakmor', false],
      ['2', 'Attack Skorpin', true],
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

describe('isNamedInFight', () => {
  it('names the enemies standing in the fight, but not the ghost, which has forgotten its name', () => {
    expect(isNamedInFight(crabs, 'lake_crab_2')).toBe(true);
    expect(isNamedInFight(withEnemyHp(crabs, 'lake_crab_2', 0), 'lake_crab_2')).toBe(false);
    expect(isNamedInFight(crabs, 'fen_bat_1')).toBe(false);
    expect(isNamedInFight(goblin, 'goblin')).toBe(true);
    expect(isNamedInFight(fight('fen_ghost'), 'fen_ghost')).toBe(false);
    expect(isNamedInFight(start, 'lake_crab_1')).toBe(false);
  });
});

describe('the sides of a fight', () => {
  it('shows the hero and every enemy with HP and armour class', () => {
    expect(combatantCards(goblin, combatOf(goblin))).toEqual({
      party: [{ id: 'player', name: 'You', hp: { current: 20, max: 20 }, armorClass: 12 }],
      enemies: [{ id: 'goblin', name: 'Snibrik', hp: { current: 9, max: 9 }, armorClass: 12 }],
    });
    const { enemies } = combatantCards(crabs, combatOf(crabs));
    expect(enemies.map(({ name }) => name)).toEqual(['Klakmor', 'Skorpin']);
  });

  it('has the order of the turns, the fallen included', () => {
    const state = withEnemyHp(crabs, 'lake_crab_1', 0);
    expect(turnOrder(state, combatOf(state)).map(({ name, state: s }) => [name, s])).toEqual([
      ['You', 'now'],
      ['Klakmor', 'down'],
      ['Skorpin', 'waits'],
    ]);
  });

  it('has a title that says who is fought', () => {
    expect(fightTitle(combatOf(goblin))).toBe('Fight with the goblin');
    expect(fightTitle(combatOf(crabs))).toBe('Fight with 2 crabs');
    expect(fightTitle(combatOf(fight('ridge_bats')))).toBe('Fight with a skull and 2 bats');
  });
});

describe('a fight with Mira', () => {
  /** Her turn: the hero, with this many of 22 HP, has just had theirs. */
  const mirasTurn = (hp = 22, healingAttempts = 3): GameState => {
    const rules = withMiraFollowing(undefined, { healingAttempts });
    const state = fight('lake_crabs', {
      ...rules,
      player: { ...rules.player, hp: { current: hp, max: 22 } },
    });
    return { ...state, combat: { ...combatOf(state), turn: 'mira' } };
  };
  const options = (state: GameState) =>
    combatChoices(state, null).map(({ key, label, available }) => [key, label, available]);

  it('has her card and her place in the order', () => {
    const state = mirasTurn();
    expect(combatantCards(state, combatOf(state)).party).toEqual([
      { id: 'player', name: 'You', hp: { current: 22, max: 22 }, armorClass: 12 },
      { id: 'mira', name: 'Mira', hp: { current: 16, max: 16 }, armorClass: 11 },
    ]);
    expect(turnOrder(state, combatOf(state)).map(({ name, state: s }) => [name, s])).toEqual([
      ['You', 'waits'],
      ['Mira', 'now'],
      ['Klakmor', 'waits'],
      ['Skorpin', 'waits'],
    ]);
  });

  it('offers her attack, Guard and Heal with their dice, but no escape', () => {
    expect(options(mirasTurn(10))).toEqual([
      ['1', 'Attack Klakmor', true],
      ['2', 'Attack Skorpin', true],
      ['G', 'Guard', true],
      ['H', 'Heal', true],
    ]);
    expect(combatChoices(mirasTurn(10), null).map(({ detail }) => detail)).toEqual([
      'd20 +2 · damage d6',
      'd20 +2 · damage d6',
      'your AC +2 until the end of the round',
      'd20 +3, DC 11 · heals d6 +3 · 3 of 3 left',
    ]);
    expect(effects(mirasTurn(10), null)).toEqual([
      'attack',
      'attack',
      'companion_guard',
      'companion_heal',
    ]);
  });

  it('says why she cannot heal now', () => {
    const heal = (state: GameState) => combatChoices(state, null).at(-1);
    expect(heal(mirasTurn(22))).toMatchObject({
      available: false,
      detail: 'You are at full health.',
    });
    expect(heal(mirasTurn(10, 0))?.available).toBe(false);
    expect(heal(mirasTurn(10, 0))?.detail).toMatch(/rest/);
  });

  it("offers the hero's own actions on the hero's turn", () => {
    const state = mirasTurn(10);
    const heros = { ...state, combat: { ...combatOf(state), turn: 'player' } };
    expect(options(heros).map(([key]) => key)).toEqual(['1', '2', 'F']);
  });
});
