import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createInitialGameState,
  createScriptedRng,
  type GameState,
} from '@tiny-realms/engine';
import { combatChoices, combatantCards } from './combatView';

const start = createInitialGameState();
const fighting = applyAction(start, { type: 'start_combat' }, createScriptedRng([])).state;
const effects = (state: GameState, result: Parameters<typeof combatChoices>[1]) =>
  combatChoices(state, result).map((choice) =>
    choice.effect.type === 'action' ? choice.effect.action.type : choice.effect.type,
  );

describe('combatChoices', () => {
  it('offers attack and flee with their dice while fighting', () => {
    expect(combatChoices(fighting, null)).toEqual([
      {
        label: 'Atak',
        detail: 'k20 +2 przeciw KP 12 · obrażenia k6 +2',
        effect: { type: 'action', action: { type: 'attack' } },
      },
      {
        label: 'Ucieczka',
        detail: 'Zręczność, ST 10',
        effect: { type: 'action', action: { type: 'flee' } },
      },
    ]);
  });

  it('offers nothing to do outside a fight', () => {
    expect(combatChoices(start, null)).toEqual([]);
  });

  it('leads out of a victory or an escape', () => {
    expect(effects(start, 'victory')).toEqual(['dismiss']);
    expect(effects(start, 'fled')).toEqual(['dismiss']);
  });

  it('offers only a restart after a defeat', () => {
    expect(effects(start, 'defeat')).toEqual(['restart']);
  });
});

describe('combatantCards', () => {
  it('shows the hero and the goblin with HP and armour class', () => {
    expect(combatantCards(fighting)).toEqual([
      { id: 'player', name: 'Ty', hp: { current: 20, max: 20 }, armorClass: 12 },
      { id: 'goblin', name: 'Goblin', hp: { current: 9, max: 9 }, armorClass: 12 },
    ]);
  });
});
