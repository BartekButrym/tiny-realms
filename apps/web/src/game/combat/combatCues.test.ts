import { describe, expect, it } from 'vitest';
import { createInitialGameState, type GameState } from '@tiny-realms/engine';
import { withMiraFollowing } from '../../test/companion';
import { withEnemyHp } from '../../test/enemies';
import type { RollDisplay } from '../dice/rollDisplay';
import { combatPose, strikeCue } from './combatCues';

const roll = (strike?: RollDisplay['strike']): RollDisplay => ({
  title: 'Your attack',
  stake: 'against AC 12',
  die: 'd20',
  dice: [15],
  modifiers: [],
  total: 15,
  target: { label: 'AC', value: 12 },
  verdict: 'Hit',
  tone: 'success',
  ...(strike ? { strike } : {}),
});

describe('strikeCue', () => {
  it('swings the attacker and makes a hit target flinch', () => {
    const hit = roll({ attacker: 'player', target: 'lake_crab_2', hit: true });
    expect(strikeCue(hit, 'player')).toBe('attack');
    expect(strikeCue(hit, 'lake_crab_2')).toBe('hit');
    // Its neighbour in the fight has nothing to do with it.
    expect(strikeCue(hit, 'lake_crab_1')).toBeNull();
  });

  it('leaves a missed target alone', () => {
    expect(
      strikeCue(roll({ attacker: 'goblin', target: 'player', hit: false }), 'player'),
    ).toBeNull();
    expect(strikeCue(roll({ attacker: 'goblin', target: 'player', hit: false }), 'goblin')).toBe(
      'attack',
    );
  });

  it('ignores rolls that are not attacks', () => {
    expect(strikeCue(roll(), 'player')).toBeNull();
    expect(strikeCue(undefined, 'player')).toBeNull();
  });
});

describe('combatPose', () => {
  const start = createInitialGameState();
  const goblinDead: GameState = withEnemyHp(start, 'goblin', 0);
  const heroDown: GameState = {
    ...start,
    player: { ...start.player, hp: { current: 0, max: 20 } },
  };

  it('lays the defeated side down', () => {
    expect(combatPose(goblinDead, 'victory', false, 'goblin')).toBe('down');
    expect(combatPose(heroDown, 'defeat', false, 'player')).toBe('down');
    expect(combatPose(start, null, false, 'goblin')).toBeNull();
    // In the middle of a fight, the others still stand.
    const oneDown = withEnemyHp(start, 'lake_crab_1', 0);
    expect(combatPose(oneDown, null, false, 'lake_crab_1')).toBe('down');
    expect(combatPose(oneDown, null, false, 'lake_crab_2')).toBeNull();
  });

  it('cheers the hero after a won fight, once the rolls have been seen', () => {
    expect(combatPose(goblinDead, 'victory', true, 'player')).toBeNull();
    expect(combatPose(goblinDead, 'victory', false, 'player')).toBe('victory');
    expect(combatPose(goblinDead, null, false, 'player')).toBeNull();
  });
});

describe('the pose of Mira', () => {
  const unhurt = withMiraFollowing();
  const fallen = withMiraFollowing(undefined, { hp: { current: 0, max: 16 } });

  it('is down while she is unconscious, and a cheer after a won fight', () => {
    expect(combatPose(fallen, null, false, 'mira')).toBe('down');
    expect(combatPose(unhurt, null, false, 'mira')).toBeNull();
    expect(combatPose(unhurt, 'victory', true, 'mira')).toBeNull();
    expect(combatPose(unhurt, 'victory', false, 'mira')).toBe('victory');
  });
});
