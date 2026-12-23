import { describe, expect, it } from 'vitest';
import { isEnemyStanding } from '../enemy/enemies';
import { countItem } from '../inventory/inventory';
import { QUESTS } from '../quest/definitions';
import { questState, questStatus } from '../quest/progress';
import { TEST_QUESTS } from '../quest/testQuests';
import { createScriptedRng, rngForRolls, type ScriptedRoll } from '../rng/rng';
import { applyAction, restoreGameState } from './applyAction';
import { actionCheck, actionRejection } from './availability';
import { createInitialGameState } from './state';
import type { GameAction, GameState } from './types';

const d20 = (value: number): ScriptedRoll => ({ sides: 20, value });
const d6 = (value: number): ScriptedRoll => ({ sides: 6, value });

describe('quests from data', () => {
  const fresh = createInitialGameState(undefined, TEST_QUESTS);
  const act = (state: GameState, action: GameAction, rolls: readonly ScriptedRoll[] = []) =>
    applyAction(state, action, rngForRolls(rolls), TEST_QUESTS);
  const accept = (questId: string): GameAction => ({ type: 'accept_quest', questId });
  const turnIn = (questId: string): GameAction => ({ type: 'turn_in_quest', questId });
  const talk = (characterId: string): GameAction => ({ type: 'talk_to', characterId });
  const force: GameAction = { type: 'attempt_approach', questId: 'gate', approachId: 'force' };
  const refusal = (state: GameState, action: GameAction) =>
    actionRejection(state, action, TEST_QUESTS);
  const withHerbs = (state: GameState, quantity: number): GameState =>
    restoreGameState(
      { ...state, player: { ...state.player, inventory: [{ id: 'herbs', quantity }] } },
      TEST_QUESTS,
    );

  /** The errand from the first talk to the reward. */
  function finishErrand(from: GameState): GameState {
    let state = act(from, accept('errand')).state;
    state = withHerbs(state, 5);
    state = act(state, { type: 'reach_place', placeId: 'mill' }).state;
    state = act(state, talk('baker')).state;
    return act(state, turnIn('errand')).state;
  }

  it('learns of a quest from its giver', () => {
    expect(questState(fresh, 'errand').known).toBe(false);
    const heard = act(fresh, talk('miller'));
    expect(questState(heard.state, 'errand').known).toBe(true);
    expect(heard.events).toEqual([{ type: 'talked_to', characterId: 'miller' }]);
    // Hearing it again changes nothing at all.
    expect(act(heard.state, talk('miller')).state).toBe(heard.state);
  });

  it('goes through the objectives in order and pays at the end', () => {
    const accepted = act(fresh, accept('errand'));
    expect(accepted.events).toEqual([
      { type: 'quest_status_changed', questId: 'errand', from: 'available', to: 'active' },
    ]);
    expect(refusal(accepted.state, turnIn('errand'))).toBe('quest_not_finished');

    const gathered = withHerbs(accepted.state, 5);
    // The baker comes after the mill.
    const early = act(gathered, talk('baker')).state;
    expect(questState(early, 'errand').progress).toEqual({ herbs: 3, mill: 0, baker: 0 });
    const there = act(early, { type: 'reach_place', placeId: 'mill' });
    expect(there.events.at(-1)).toMatchObject({
      type: 'quest_objective_progressed',
      objectiveId: 'mill',
      current: 1,
      required: 1,
    });
    const ready = act(there.state, talk('baker')).state;
    expect(questStatus(ready, 'errand')).toBe('ready_to_turn_in');

    const done = act(ready, turnIn('errand'));
    expect(done.events).toEqual([
      { type: 'item_removed', itemId: 'herbs', quantity: 3 },
      {
        type: 'quest_status_changed',
        questId: 'errand',
        from: 'ready_to_turn_in',
        to: 'completed',
      },
      { type: 'coins_added', amount: 4 },
      { type: 'xp_gained', amount: 250 },
      // Two levels at once are one piece of news.
      { type: 'level_up', level: 3, points: 2, hp: { current: 24, max: 24 } },
      { type: 'flag_set', flag: 'mill_runs' },
      { type: 'quest_status_changed', questId: 'gate', from: 'locked', to: 'available' },
    ]);
    expect(done.state.player).toMatchObject({
      coins: 4,
      xp: 250,
      level: 3,
      unspentPoints: 2,
      inventory: [{ id: 'herbs', quantity: 2 }],
    });
    expect(done.state.flags).toEqual(['mill_runs']);
    expect(questState(done.state, 'errand').progress).toEqual({ herbs: 3, mill: 1, baker: 1 });
    expect(refusal(done.state, turnIn('errand'))).toBe('quest_already_completed');
    expect(refusal(done.state, accept('errand'))).toBe('quest_already_started');
  });

  it('keeps a locked quest closed until its prerequisite is completed', () => {
    expect(refusal(fresh, accept('gate'))).toBe('quest_locked');
    expect(refusal(fresh, force)).toBe('quest_locked');
    expect(refusal(fresh, turnIn('gate'))).toBe('quest_not_started');
    expect(refusal(finishErrand(fresh), accept('gate'))).toBeNull();
  });

  it('records the approach that worked, and only that one', () => {
    const open = act(finishErrand(fresh), accept('gate')).state;
    const failed = act(open, force, [d20(3)]).state;
    expect(questState(failed, 'gate').approach).toBeNull();
    const forced = act(failed, force, [d20(12)]);
    expect(forced.events.map((event) => event.type)).toEqual([
      'ability_check',
      'flag_set',
      'quest_objective_progressed',
    ]);
    expect(questState(forced.state, 'gate')).toMatchObject({
      approach: 'force',
      progress: { goblin: 0, open: 1 },
    });
    expect(refusal(forced.state, force)).toBe('approach_already_used');
  });

  it('counts an enemy defeated before the quest was given', () => {
    let state = act(fresh, { type: 'start_combat', encounterId: 'goblin' }).state;
    state = act(state, { type: 'attack', targetId: 'goblin' }, [d20(20), d6(6), d6(6)]).state;
    state = act(finishErrand(state), accept('gate')).state;
    expect(questState(state, 'gate').progress.goblin).toBe(1);
    expect(questStatus(act(state, force, [d20(15)]).state, 'gate')).toBe('ready_to_turn_in');
  });

  it('refuses a quest whose items are gone, whatever its status says', () => {
    const broken: GameState = {
      ...fresh,
      quests: {
        ...fresh.quests,
        errand: { ...questState(fresh, 'errand'), status: 'ready_to_turn_in' },
      },
    };
    expect(refusal(broken, turnIn('errand'))).toBe('quest_not_finished');
    // Loading puts such a state right.
    expect(questStatus(restoreGameState(broken, TEST_QUESTS), 'errand')).toBe('active');
  });
});

describe('approaches with a price, found items and failed ways', () => {
  const fresh = createInitialGameState(undefined, TEST_QUESTS);
  const act = (state: GameState, action: GameAction, rolls: readonly ScriptedRoll[] = []) =>
    applyAction(state, action, rngForRolls(rolls), TEST_QUESTS);
  const refusal = (state: GameState, action: GameAction) =>
    actionRejection(state, action, TEST_QUESTS);
  const questId = 'well';
  const attempt = (approachId: string): GameAction => ({
    type: 'attempt_approach',
    questId,
    approachId,
  });
  const pickUp = (pickupId: string): GameAction => ({ type: 'pick_up', questId, pickupId });
  const accepted = act(fresh, { type: 'accept_quest', questId }).state;
  const withCoins = (state: GameState, coins: number): GameState => ({
    ...state,
    player: { ...state.player, coins },
  });
  const herbs = (state: GameState) => countItem(state.player.inventory, 'herbs');
  const gather = (state: GameState, ...ids: string[]) =>
    ids.reduce((result, id) => act(result, pickUp(id)).state, state);

  it('takes a pickup once, also before the quest is accepted', () => {
    const { state, events } = act(fresh, pickUp('herbs_1'));
    expect(events).toEqual([{ type: 'item_added', itemId: 'herbs', quantity: 1 }]);
    expect(state.taken).toEqual(['herbs_1']);
    expect(refusal(state, pickUp('herbs_1'))).toBe('already_taken');
    expect(refusal(state, pickUp('herbs_2'))).toBeNull();
    const full = { ...fresh.player, inventory: [{ id: 'herbs', quantity: 20 } as const] };
    expect(refusal({ ...fresh, player: full }, pickUp('herbs_1'))).toBe('inventory_full');
  });

  it('is done by whoever can pay, without a roll', () => {
    const poor = gather(accepted, 'herbs_1');
    expect(refusal(poor, attempt('pay'))).toBe('not_enough_coins');
    expect(refusal(withCoins(poor, 9), attempt('pay'))).toBe('missing_item');
    const rich = withCoins(gather(poor, 'herbs_2', 'herbs_3'), 9);
    expect(actionCheck(rich, attempt('pay'), TEST_QUESTS)).toBeNull();
    const { state, events } = act(rich, attempt('pay'));
    expect(events).toEqual([
      { type: 'item_removed', itemId: 'herbs', quantity: 2 },
      { type: 'coins_removed', amount: 4 },
      { type: 'flag_set', flag: 'well_clear' },
      { type: 'quest_status_changed', questId, from: 'active', to: 'ready_to_turn_in' },
    ]);
    expect(questState(state, questId).approach).toBe('pay');
    expect(state.player.coins).toBe(5);
    // What was not needed is handed in with the quest.
    expect(herbs(state)).toBe(1);
    expect(herbs(act(state, { type: 'turn_in_quest', questId }).state)).toBe(0);
  });

  it('leaves nothing to pick up once the quest has been solved', () => {
    const solved = act(withCoins(gather(accepted, 'herbs_1', 'herbs_2'), 4), attempt('pay')).state;
    expect(refusal(solved, pickUp('herbs_3'))).toBe('approach_already_used');
    const done = act(solved, { type: 'turn_in_quest', questId }).state;
    expect(refusal(done, pickUp('herbs_3'))).toBe('quest_already_completed');
  });

  it.each([
    ['failure', 3],
    ['critical failure', 1],
  ])('closes only the way that ended in a %s, and takes its price', (_, roll) => {
    expect(refusal(accepted, attempt('climb'))).toBe('missing_item');
    const ready = gather(accepted, 'herbs_1', 'herbs_2', 'herbs_3');
    const failed = act(ready, attempt('climb'), [d20(roll)]).state;
    expect(herbs(failed)).toBe(2);
    expect(questState(failed, questId)).toMatchObject({ approach: null, closed: ['climb'] });
    expect(refusal(failed, attempt('climb'))).toBe('approach_closed');
    expect(refusal(withCoins(failed, 4), attempt('pay'))).toBeNull();
    expect(refusal(failed, { type: 'start_combat', encounterId: 'lake_crabs' })).toBeNull();
  });

  it('is won by a fight once the whole group is beaten, also in two fights', () => {
    const attack = (targetId: string): GameAction => ({ type: 'attack', targetId });
    const fight: GameAction = { type: 'start_combat', encounterId: 'lake_crabs' };
    let state = act(accepted, fight).state;
    state = act(state, attack('lake_crab_1'), [d20(18), d6(6), d20(2)]).state;
    state = act(state, { type: 'flee' }, [d20(18)]).state;
    expect(questState(state, questId).approach).toBeNull();
    expect(state.flags).toEqual([]);
    state = act(state, fight).state;
    state = act(state, attack('lake_crab_2'), [d20(18), d6(6)]).state;
    expect(questState(state, questId)).toMatchObject({
      status: 'ready_to_turn_in',
      approach: 'fight',
    });
  });
});

describe('the approach to the lost amulet', () => {
  const start = createInitialGameState();
  const act = (state: GameState, action: GameAction, rolls: readonly ScriptedRoll[] = []) =>
    applyAction(state, action, rngForRolls(rolls)).state;
  const attempt = (approachId: string): GameAction => ({
    type: 'attempt_approach',
    questId: 'lost_amulet',
    approachId,
  });
  const approach = (state: GameState) => questState(state, 'lost_amulet').approach;
  const beatGoblin = (state: GameState) =>
    act(
      act(state, { type: 'start_combat', encounterId: 'goblin' }),
      { type: 'attack', targetId: 'goblin' },
      [d20(20), d6(6), d6(6)],
    );

  it('is the one that brought the amulet, also before the quest is accepted', () => {
    expect(approach(act(start, attempt('persuade_goblin'), [d20(15)]))).toBe('persuade_goblin');
    expect(approach(act(start, attempt('steal_amulet'), [d20(15)]))).toBe('steal_amulet');
    expect(approach(beatGoblin(start))).toBe('fight_goblin');
  });

  it('stays the same when the goblin falls after a theft', () => {
    const state = beatGoblin(act(start, attempt('steal_amulet'), [d20(15)]));
    expect(isEnemyStanding(state, 'goblin')).toBe(false);
    expect(approach(state)).toBe('steal_amulet');
  });
});

describe('QUESTS', () => {
  it('is consistent: ids, prerequisites, objectives and approaches', () => {
    for (const [id, quest] of Object.entries(QUESTS)) {
      expect(quest.id).toBe(id);
      for (const needed of quest.prerequisites) expect(QUESTS[needed], needed).toBeDefined();
      for (const list of [quest.objectives, quest.approaches]) {
        expect(new Set(list.map((entry) => entry.id)).size).toBe(list.length);
      }
    }
    const pickups = Object.values(QUESTS).flatMap((quest) => quest.pickups.map(({ id }) => id));
    expect(new Set(pickups).size).toBe(pickups.length);
  });

  it('can always be finished without a roll that may fail for good', () => {
    for (const { id, approaches } of Object.values(QUESTS)) {
      expect(
        approaches.some(({ type }) => type !== 'check'),
        id,
      ).toBe(true);
    }
  });

  it('rolls nothing for the actions without dice', () => {
    const { state } = applyAction(
      createInitialGameState(),
      { type: 'accept_quest', questId: 'lost_amulet' },
      createScriptedRng([]),
    );
    expect(questStatus(state, 'lost_amulet')).toBe('active');
  });
});
