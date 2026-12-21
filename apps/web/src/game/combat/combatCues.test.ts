import { describe, expect, it } from 'vitest';
import { createInitialGameState, type GameState } from '@tiny-realms/engine';
import type { RollDisplay } from '../dice/rollDisplay';
import { combatPose, strikeCue } from './combatCues';

const roll = (strike?: RollDisplay['strike']): RollDisplay => ({
  title: 'Twój atak',
  stake: 'przeciw KP 12',
  die: 'd20',
  dice: [15],
  modifiers: [],
  total: 15,
  target: { label: 'KP', value: 12 },
  verdict: 'Trafienie',
  tone: 'success',
  ...(strike ? { strike } : {}),
});

describe('strikeCue', () => {
  it('swings the attacker and makes a hit target flinch', () => {
    const hit = roll({ attacker: 'player', hit: true });
    expect(strikeCue(hit, 'player')).toBe('attack');
    expect(strikeCue(hit, 'goblin')).toBe('hit');
  });

  it('leaves a missed target alone', () => {
    expect(strikeCue(roll({ attacker: 'goblin', hit: false }), 'player')).toBeNull();
    expect(strikeCue(roll({ attacker: 'goblin', hit: false }), 'goblin')).toBe('attack');
  });

  it('ignores rolls that are not attacks', () => {
    expect(strikeCue(roll(), 'player')).toBeNull();
    expect(strikeCue(undefined, 'player')).toBeNull();
  });
});

describe('combatPose', () => {
  const start = createInitialGameState();
  const goblinDead: GameState = { ...start, goblin: { ...start.goblin, alive: false } };
  const heroDown: GameState = {
    ...start,
    player: { ...start.player, hp: { current: 0, max: 20 } },
  };

  it('lays the defeated side down', () => {
    expect(combatPose(goblinDead, 'victory', false, 'goblin')).toBe('down');
    expect(combatPose(heroDown, 'defeat', false, 'player')).toBe('down');
    expect(combatPose(start, null, false, 'goblin')).toBeNull();
  });

  it('cheers the hero after a won fight, once the rolls have been seen', () => {
    expect(combatPose(goblinDead, 'victory', true, 'player')).toBeNull();
    expect(combatPose(goblinDead, 'victory', false, 'player')).toBe('victory');
    expect(combatPose(goblinDead, null, false, 'player')).toBeNull();
  });
});
