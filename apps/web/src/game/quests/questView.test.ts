import { describe, expect, it } from 'vitest';
import { FINAL_QUEST, QUESTS, createInitialGameState } from '@tiny-realms/engine';
import { AMULET_FOUND, withAmuletQuest } from '../../test/quests';
import { checkName } from '../text/labels';
import { REGIONS } from '../world/regions';
import { questTexts } from './questTexts';
import { isTrackable, journal, nextStep, nextTracked, trackableQuests } from './questView';

const start = createInitialGameState();
const active = withAmuletQuest(start, { status: 'active' });
const ready = withAmuletQuest(start, AMULET_FOUND);
const completed = withAmuletQuest(start, { ...AMULET_FOUND, status: 'completed' });
const unknown = withAmuletQuest(start, { known: false });
const id = 'lost_amulet';

describe('the texts of the quests', () => {
  it('cover every objective, approach and check in the engine', () => {
    for (const quest of Object.values(QUESTS)) {
      const texts = questTexts(quest.id);
      expect(Object.keys(texts.objectives)).toEqual(quest.objectives.map((o) => o.id));
      expect(Object.keys(texts.approaches)).toEqual(quest.approaches.map((a) => a.id));
      for (const approach of quest.approaches) {
        if (approach.type === 'check') expect(checkName(approach.id)).not.toBe('Check');
      }
    }
    expect(questTexts(FINAL_QUEST).ending).not.toBe('');
  });
});

describe('nextStep', () => {
  it('says what to do and where, in every status', () => {
    expect(nextStep(start, id)).toMatchObject({
      text: 'Talk to the ranger at the camp.',
      target: { name: 'The ranger at the camp' },
    });
    expect(nextStep(active, id)).toMatchObject({
      text: "Find the ranger's amulet in the old ruins.",
      target: { name: 'The old ruins' },
    });
    expect(nextStep(ready, id)).toMatchObject({
      text: 'Bring the amulet back to the ranger.',
      target: { name: 'The ranger at the camp' },
    });
    expect(nextStep(completed, id)).toEqual({
      text: 'Completed: the ranger has the amulet back.',
      target: null,
    });
  });

  it('points at places inside the forest', () => {
    const { center, radius } = REGIONS[0]!;
    for (const state of [start, active, ready]) {
      const target = nextStep(state, id).target!;
      expect(Math.hypot(target.position.x - center.x, target.position.z - center.z)).toBeLessThan(
        radius,
      );
    }
  });
});

describe('journal', () => {
  it('moves the quest from available through active to completed', () => {
    const ids = (state: typeof start) => {
      const { active: a, available, completed: c } = journal(state);
      return [available, a, c].map((entries) => entries.map((entry) => entry.id));
    };
    expect(ids(start)).toEqual([[id], [], []]);
    expect(ids(active)).toEqual([[], [id], []]);
    expect(ids(ready)).toEqual([[], [id], []]);
    expect(ids(completed)).toEqual([[], [], [id]]);
  });

  it('hides a quest the hero has not heard of', () => {
    expect(journal(unknown)).toEqual({ active: [], available: [], completed: [] });
    expect(nextTracked(unknown, null)).toBeNull();
  });

  it('shows the objectives and the approach that worked', () => {
    expect(journal(active).active[0]).toMatchObject({
      objectives: [{ id: 'amulet', done: false, count: null }],
      approach: null,
    });
    expect(journal(ready).active[0]).toMatchObject({
      objectives: [{ id: 'amulet', done: true, count: null }],
      approach: 'Your words won the goblin over: it handed the amulet back willingly.',
    });
  });
});

describe('tracking', () => {
  it('is for quests that are known and not finished', () => {
    expect([start, active, ready].every((state) => isTrackable(state, id))).toBe(true);
    expect([unknown, completed].some((state) => isTrackable(state, id))).toBe(false);
    expect(trackableQuests(active)).toEqual([id]);
    expect(trackableQuests(completed)).toEqual([]);
  });

  it('starts with a quest the hero knows, and stays on it when it is the last one', () => {
    expect(nextTracked(start, null)).toBe(id);
    expect(nextTracked(completed, id)).toBe(id);
  });
});
