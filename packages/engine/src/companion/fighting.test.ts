import { describe, expect, it } from 'vitest';
import { enemyState } from '../enemy/enemies';
import { applyAction } from '../game/applyAction';
import { createInitialGameState } from '../game/state';
import type { GameAction, GameEvent, GameState } from '../game/types';
import { rngForRolls, type ScriptedRoll } from '../rng/rng';
import type { CompanionState } from './types';

const d20 = (value: number): ScriptedRoll => ({ sides: 20, value });
const d6 = (value: number): ScriptedRoll => ({ sides: 6, value });
/** Whom an enemy goes for while both stand: the hero is 1, Mira 2. */
const at = (who: 'hero' | 'mira'): ScriptedRoll => ({ sides: 2, value: who === 'hero' ? 1 : 2 });
const MISS = d20(2);

const act = (state: GameState, action: GameAction, ...rolls: ScriptedRoll[]) =>
  applyAction(state, action, rngForRolls(rolls));
const attack = (targetId: string): GameAction => ({ type: 'attack', targetId });
const GUARD: GameAction = { type: 'companion_guard' };
const HEAL: GameAction = { type: 'companion_heal' };
const FLEE: GameAction = { type: 'flee' };
const types = (events: readonly GameEvent[]) => events.map(({ type }) => type);

const start = createInitialGameState();
type Setup = { hero?: number; mira?: Partial<CompanionState>; encounterId?: string };

/** The first turn of a fight: the hero with this many of 20 HP, and Mira with 14 HP beside them. */
function fight({ hero = 20, mira = {}, encounterId = 'lake_crabs' }: Setup = {}): GameState {
  const state: GameState = {
    ...start,
    player: { ...start.player, hp: { current: hero, max: 20 }, coins: 10 },
    companion: { ...start.companion, status: 'following', ...mira },
  };
  return act(state, { type: 'start_combat', encounterId }).state;
}

/** The same once the hero has swung at the first crab and missed. */
const miraActs = (setup?: Setup) => act(fight(setup), attack('lake_crab_1'), MISS).state;
const down = (current = 0) => ({ hp: { current, max: 14 } });

describe('Mira in a fight', () => {
  it('fights only while she follows', () => {
    expect(fight().combat?.party).toEqual(['player', 'mira']);
    for (const status of ['unmet', 'available', 'waiting'] as const) {
      expect(fight({ mira: { status } }).combat?.party).toEqual(['player']);
    }
  });

  it('has her turn after the hero and before the enemies', () => {
    const hero = act(fight(), attack('lake_crab_1'), MISS);
    expect(types(hero.events)).toEqual(['attack']);
    expect(hero.state.combat).toMatchObject({ turn: 'mira', round: 1 });
    const mira = act(hero.state, attack('lake_crab_1'), MISS, at('hero'), MISS, at('mira'), MISS);
    expect(
      mira.events.flatMap((event) =>
        event.type === 'attack' ? [[event.attack.attackerId, event.attack.targetId]] : [],
      ),
    ).toEqual([
      ['mira', 'lake_crab_1'],
      ['lake_crab_1', 'player'],
      ['lake_crab_2', 'mira'],
    ]);
    expect(mira.state.combat).toMatchObject({ turn: 'player', round: 2 });
  });

  it('attacks whom she is told to: d20 + 2 for d6, against AC 11 herself', () => {
    const { state, events } = act(
      miraActs(),
      attack('lake_crab_2'),
      d20(11),
      d6(4),
      at('mira'),
      d20(9),
      d6(3),
      at('mira'),
      d20(8),
    );
    expect(enemyState(state, 'lake_crab_2').hp.current).toBe(3);
    expect(events).toMatchObject([
      {
        attack: { roll: { total: 13, target: 13 }, damage: { rolls: [4], modifier: 0, total: 4 } },
      },
      // Crabs have +2 to hit.
      { attack: { roll: { total: 11, target: 11 }, targetHp: { current: 11, max: 14 } } },
      { attack: { roll: { total: 10, target: 11 }, damage: null } },
    ]);
    expect(state.companion.hp).toEqual({ current: 11, max: 14 });
    expect(state.player.hp.current).toBe(20);
  });
});

describe('Guard', () => {
  const targets = (events: readonly GameEvent[]) =>
    events.flatMap((event) => (event.type === 'attack' ? [event.attack.roll.target] : []));

  it("raises the hero's AC by 2 against every attack of the round, and only the hero's", () => {
    // 11 + 2 would have hit the AC of 12.
    const { state, events } = act(miraActs(), GUARD, at('hero'), d20(11), at('mira'), MISS);
    expect(types(events)).toEqual(['companion_guarding', 'attack', 'attack']);
    expect(events[0]).toEqual({ type: 'companion_guarding', armorClassBonus: 2 });
    expect(targets(events)).toEqual([14, 11]);
    expect(state.player.hp.current).toBe(20);
  });

  it('ends with the round', () => {
    const guarded = act(miraActs(), GUARD, at('hero'), MISS, at('hero'), MISS).state;
    const next = act(guarded, attack('lake_crab_1'), MISS).state;
    const { events } = act(next, attack('lake_crab_1'), MISS, at('hero'), MISS, at('hero'), MISS);
    expect(targets(events)).toEqual([13, 12, 12]);
  });
});

describe('Heal in a fight', () => {
  it('is her whole turn: the same check, then the enemies strike', () => {
    const { state, events } = act(
      miraActs({ hero: 5 }),
      HEAL,
      d20(8),
      d6(4),
      at('hero'),
      d20(15),
      d6(2),
      at('mira'),
      MISS,
    );
    expect(types(events)).toEqual(['companion_healing', 'attack', 'attack']);
    expect(events[0]).toMatchObject({
      check: { total: 11, target: 11 },
      hp: { current: 12, max: 20 },
      attemptsLeft: 2,
    });
    expect(state.player.hp.current).toBe(10);
    expect(state.companion.healingAttempts).toBe(2);
    expect(state.combat).toMatchObject({ turn: 'player', round: 2 });
  });

  it('uses up the attempt and the turn when it fails', () => {
    const { state } = act(miraActs({ hero: 5 }), HEAL, d20(7), at('hero'), MISS, at('hero'), MISS);
    expect(state.player.hp.current).toBe(5);
    expect(state.companion.healingAttempts).toBe(2);
    expect(state.combat?.turn).toBe('player');
  });

  it.each([
    ['at full HP', miraActs(), 'full_health'],
    [
      'without attempts',
      miraActs({ hero: 5, mira: { healingAttempts: 0 } }),
      'no_healing_attempts',
    ],
  ])('is refused %s, and she can still do something else', (_, state, reason) => {
    const refused = act(state, HEAL);
    expect(refused.state).toBe(state);
    expect(refused.events).toEqual([{ type: 'action_rejected', action: 'companion_heal', reason }]);
  });
});

describe('whose turn it is', () => {
  const reasonOf = (state: GameState, action: GameAction) => {
    const [event] = act(state, action).events;
    return event?.type === 'action_rejected' ? event.reason : null;
  };

  it('leaves the escape to the hero, and Guard and Heal to Mira', () => {
    expect(reasonOf(miraActs({ hero: 5 }), FLEE)).toBe('not_your_turn');
    expect(reasonOf(fight({ hero: 5 }), GUARD)).toBe('not_your_turn');
    expect(reasonOf(fight({ hero: 5 }), HEAL)).toBe('not_your_turn');
  });

  it('has no Guard outside a fight', () => {
    expect(reasonOf({ ...start, companion: miraActs().companion }, GUARD)).toBe('not_in_combat');
  });

  it('lets the hero flee with her', () => {
    const { state, events } = act(fight(), FLEE, d20(12));
    expect(events.at(-1)).toMatchObject({ type: 'combat_ended', outcome: 'fled' });
    expect(state.combat).toBeNull();
    expect(state.companion.status).toBe('following');
  });
});

describe('Mira at 0 HP', () => {
  const falls = () =>
    act(
      miraActs({ mira: down(2) }),
      attack('lake_crab_1'),
      MISS,
      at('mira'),
      d20(15),
      d6(5),
      // Only the hero is left to strike at, so nothing is rolled for it.
      MISS,
    );

  it('is unconscious: no turn, and nobody strikes at her', () => {
    const { state, events } = falls();
    expect(types(events)).toEqual(['attack', 'attack', 'companion_fallen', 'attack']);
    expect(state.companion.hp.current).toBe(0);
    expect(state.combat).toMatchObject({ turn: 'player', round: 2 });
    const next = act(state, attack('lake_crab_1'), MISS, MISS, MISS);
    expect(next.state.combat).toMatchObject({ turn: 'player', round: 3 });
  });

  it('is up again after a won fight, with a quarter of her HP rounded up', () => {
    let { state } = falls();
    state = act(state, attack('lake_crab_1'), d20(20), d6(6), d6(6), MISS).state;
    expect(state.companion.hp.current).toBe(0);
    const won = act(state, attack('lake_crab_2'), d20(20), d6(6), d6(6));
    expect(won.events).toContainEqual({
      type: 'companion_revived',
      hp: { current: 4, max: 14 },
    });
    expect(won.state.companion.hp).toEqual({ current: 4, max: 14 });
  });

  it('is up again after an escape', () => {
    expect(act(falls().state, FLEE, d20(15)).state.companion.hp.current).toBe(4);
  });

  it('is up again when the hero wakes up after a defeat', () => {
    const { state } = falls();
    const dying = { ...state, player: { ...state.player, hp: { current: 1, max: 20 } } };
    const lost = act(dying, attack('lake_crab_1'), MISS, d20(15), d6(3));
    expect(lost.events).toContainEqual({ type: 'player_defeated' });
    expect(lost.state.companion.hp.current).toBe(0);
    expect(act(lost.state, { type: 'wake_up' }).state.companion.hp.current).toBe(4);
  });

  it('keeps her wounds, and gets nothing extra, when she stood to the end', () => {
    const { state, events } = act(fight({ mira: down(3) }), FLEE, d20(15));
    expect(state.companion.hp.current).toBe(3);
    expect(types(events)).not.toContain('companion_revived');
  });
});

describe('the end of a fight with Mira', () => {
  it('is a defeat once the hero falls, even if she stands', () => {
    const { state, events } = act(
      miraActs({ hero: 1 }),
      attack('lake_crab_1'),
      MISS,
      at('hero'),
      d20(15),
      d6(1),
    );
    expect(events.at(-1)).toEqual({ type: 'player_defeated' });
    expect(state.companion.hp.current).toBe(14);
  });

  it('is a victory when she strikes the last blow', () => {
    let state = act(fight(), attack('lake_crab_1'), d20(20), d6(6), d6(6)).state;
    const won = act(state, attack('lake_crab_2'), d20(20), d6(6), d6(6));
    state = won.state;
    expect(won.events).toContainEqual(
      expect.objectContaining({ type: 'combat_ended', outcome: 'victory' }),
    );
    expect(state.combat).toBeNull();
    expect(state.player.xp).toBe(30);
  });
});
