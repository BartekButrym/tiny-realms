import { describe, expect, it } from 'vitest';
import { createInitialGameState, gainXp, type GameState } from '@tiny-realms/engine';
import { abilityViews } from './characterView';

const fresh = createInitialGameState();
const withXp = (xp: number): GameState => ({ ...fresh, player: gainXp(fresh.player, xp) });

describe('abilityViews', () => {
  it('previews what a point would change', () => {
    expect(
      abilityViews(withXp(100)).map(({ name, value, preview }) => [name, value, preview]),
    ).toEqual([
      ['Strength', '+2', ['Attack and damage +2 → +3']],
      ['Dexterity', '+2', ['AC 12 → 13', 'Theft and escape +2 → +3']],
      ['Charisma', '+1', ['Persuasion +1 → +2']],
      ['Constitution', '+2', ['Max health 22 → 24']],
    ]);
  });

  it('previews nothing without a point', () => {
    expect(abilityViews(fresh).every(({ preview }) => preview === null)).toBe(true);
  });

  it('knows an ability that cannot go higher', () => {
    const state = withXp(100);
    const stats = { ...state.player.stats, strength: 5 };
    const [strength, dexterity] = abilityViews({ ...state, player: { ...state.player, stats } });
    expect(strength).toMatchObject({ value: '+5', atCap: true, preview: null });
    expect(dexterity).toMatchObject({ atCap: false });
    expect(dexterity?.preview).not.toBeNull();
  });
});
