import { describe, expect, it } from 'vitest';
import {
  attemptableApproach,
  createQuestLog,
  currentObjective,
  questDefinition,
  questState,
  settleQuests,
  type QuestFacts,
} from './progress';
import { TEST_QUESTS } from './testQuests';
import type { QuestLog, QuestState } from './types';

const start = createQuestLog(TEST_QUESTS);
const nothing: QuestFacts = { inventory: [], talkedTo: [], reached: [], defeated: [] };
const herbs = (quantity: number): Partial<QuestFacts> => ({
  inventory: [{ id: 'herbs', quantity }],
});

function patch(log: QuestLog, id: string, state: Partial<QuestState>): QuestLog {
  return { ...log, quests: { ...log.quests, [id]: { ...questState(log, id), ...state } } };
}

function settle(log: QuestLog, facts: Partial<QuestFacts>) {
  const { quests, events } = settleQuests(log, TEST_QUESTS, { ...nothing, ...facts });
  return { log: { ...log, quests }, events };
}

const active = patch(start, 'errand', { status: 'active', known: true });

describe('createQuestLog', () => {
  it('opens the quests without prerequisites and locks the rest', () => {
    expect(start).toEqual({
      quests: {
        errand: {
          status: 'available',
          known: false,
          progress: { herbs: 0, mill: 0, baker: 0 },
          approach: null,
          closed: [],
        },
        gate: {
          status: 'locked',
          known: false,
          progress: { goblin: 0, open: 0 },
          approach: null,
          closed: [],
        },
        well: {
          status: 'available',
          known: false,
          progress: { clear: 0 },
          approach: null,
          closed: [],
        },
      },
      flags: [],
      taken: [],
    });
  });
});

describe('settleQuests', () => {
  it('returns the same quests when nothing has changed', () => {
    const settled = settle(active, { talkedTo: ['stranger'] });
    expect(settled.log.quests).toBe(active.quests);
    expect(settled.events).toEqual([]);
  });

  it('counts items up to the needed number, and back down when they are gone', () => {
    const two = settle(active, herbs(2));
    expect(two.events).toEqual([
      {
        type: 'quest_objective_progressed',
        questId: 'errand',
        objectiveId: 'herbs',
        current: 2,
        required: 3,
      },
    ]);
    expect(questState(settle(two.log, herbs(9)).log, 'errand').progress.herbs).toBe(3);
    expect(questState(settle(two.log, {}).log, 'errand').progress.herbs).toBe(0);
  });

  it('counts talks and places only as the current objective of an active quest', () => {
    const facts = { ...herbs(3), reached: ['mill'], talkedTo: ['baker'] };
    expect(questState(settle(start, facts).log, 'errand').progress).toEqual({
      herbs: 3,
      mill: 0,
      baker: 0,
    });
    const gathered = settle(active, facts).log;
    expect(questState(gathered, 'errand').progress).toEqual({ herbs: 3, mill: 0, baker: 0 });
    const there = settle(gathered, facts).log;
    expect(questState(there, 'errand').progress).toEqual({ herbs: 3, mill: 1, baker: 0 });
    const done = settle(there, facts);
    expect(done.events).toEqual([
      { type: 'quest_status_changed', questId: 'errand', from: 'active', to: 'ready_to_turn_in' },
    ]);
    // Losing an item reopens the quest; places and talks stay done.
    const lost = settle(done.log, {});
    expect(questState(lost.log, 'errand')).toMatchObject({
      status: 'active',
      progress: { herbs: 0, mill: 1, baker: 1 },
    });
  });

  it('remembers an enemy defeated before the quest was even open', () => {
    const settled = settle(start, { defeated: ['goblin'] });
    expect(questState(settled.log, 'gate')).toMatchObject({
      status: 'locked',
      progress: { goblin: 1 },
    });
    // Nothing the hero should know about yet.
    expect(settled.events).toEqual([]);
  });

  it('follows the world flags', () => {
    const open: QuestLog = { ...patch(start, 'gate', { status: 'active' }), flags: ['gate_open'] };
    expect(questState(settle(open, {}).log, 'gate').progress).toEqual({ goblin: 0, open: 1 });
  });

  it('opens a quest once its prerequisites are completed', () => {
    expect(settle(active, {}).log.quests.gate?.status).toBe('locked');
    const settled = settle(patch(start, 'errand', { status: 'completed' }), {});
    expect(settled.events).toEqual([
      { type: 'quest_status_changed', questId: 'gate', from: 'locked', to: 'available' },
    ]);
  });

  it('lets the hero hear of an open quest from its giver', () => {
    const heard = settle(start, { talkedTo: ['miller', 'guard'] }).log;
    expect(questState(heard, 'errand').known).toBe(true);
    // The guard says nothing of a quest that is still locked.
    expect(questState(heard, 'gate').known).toBe(false);
  });

  it('leaves a completed quest alone', () => {
    const completed = patch(start, 'errand', { status: 'completed', progress: { herbs: 3 } });
    expect(questState(settle(completed, {}).log, 'errand').progress).toEqual({ herbs: 3 });
  });
});

describe('lookups', () => {
  it('finds the first objective that is not done', () => {
    const errand = questDefinition(TEST_QUESTS, 'errand');
    expect(currentObjective(errand, { baker: 1 })?.id).toBe('herbs');
    expect(currentObjective(errand, { herbs: 3 })?.id).toBe('mill');
    expect(currentObjective(errand, { herbs: 3, mill: 1, baker: 1 })).toBeNull();
  });

  it('throws on ids that do not exist', () => {
    expect(() => questDefinition(TEST_QUESTS, 'dragon')).toThrow('Unknown quest');
    expect(() => questState(start, 'dragon')).toThrow('dragon');
    expect(() => attemptableApproach(questDefinition(TEST_QUESTS, 'gate'), 'bribe')).toThrow(
      'bribe',
    );
  });
});
