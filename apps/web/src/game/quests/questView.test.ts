import { describe, expect, it } from 'vitest';
import {
  FINAL_QUEST,
  MAX_LEVEL,
  QUESTS,
  createInitialGameState,
  questState,
  type GameState,
  type QuestState,
} from '@tiny-realms/engine';
import { withMiraFollowing, withMiraRescued } from '../../test/companion';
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
      // Either the player is told of every way, or of none.
      if (texts.ways) {
        expect(Object.keys(texts.ways)).toEqual(quest.approaches.map((a) => a.id));
      }
      for (const approach of quest.approaches) {
        if (approach.type === 'check') expect(checkName(approach.id)).not.toBe('Check');
      }
    }
    expect(questTexts(FINAL_QUEST).ending).not.toBe('');
  });
});

describe('the recommended level', () => {
  it('is one the hero can reach, highest for the finale', () => {
    const levels = Object.keys(QUESTS).map((id) => questTexts(id).recommendedLevel ?? 1);
    for (const level of levels) expect(level).toBeLessThanOrEqual(MAX_LEVEL);
    expect(questTexts(FINAL_QUEST).recommendedLevel).toBe(Math.max(...levels));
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

describe('the ways to do a quest', () => {
  const bridge = (patch: Partial<QuestState>, coins = 0, timber = 0): GameState => ({
    ...start,
    player: {
      ...start.player,
      coins,
      inventory: timber > 0 ? [{ id: 'timber', quantity: timber }] : [],
    },
    quests: {
      ...start.quests,
      broken_bridge: { ...questState(start, 'broken_bridge'), known: true, ...patch },
    },
  });
  const entry = (state: GameState) => {
    const { active: a, available, completed: c } = journal(state);
    return [...a, ...available, ...c].find((candidate) => candidate.id === 'broken_bridge')!;
  };

  it('are listed with what the hero has of the price, and which have failed', () => {
    const state = bridge({ status: 'active', closed: ['lift_stones'] }, 40, 2);
    expect(entry(state).ways).toMatchObject([
      { id: 'bring_timber', count: '2/3', failed: false },
      { id: 'pay_masons', count: '15/15', failed: false },
      { id: 'lift_stones', count: null, failed: true },
    ]);
  });

  it('are left out before the quest is accepted and once it is solved', () => {
    expect(entry(bridge({})).ways).toEqual([]);
    const solved = { status: 'ready_to_turn_in', approach: 'pay_masons' } as const;
    expect(entry(bridge({ ...solved, progress: { mend: 1 } })).ways).toEqual([]);
  });

  it('send the hero to the elder once all the timber is there', () => {
    const target = (timber: number) =>
      nextStep(bridge({ status: 'active' }, 0, timber), 'broken_bridge').target?.name;
    expect(target(2)).toBe('The broken bridge');
    expect(target(3)).toBe('The village elder');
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

describe('a quest of Mira', () => {
  it('sends the hero to the inn while she is there', () => {
    const { text, target } = nextStep(withMiraRescued(), 'fen_lights');
    expect(text).toBe('Talk to Mira at the inn in Birchford.');
    expect(target?.name).toBe('Mira at the inn');
  });

  it('sends the hero nowhere while she follows', () => {
    const following = withMiraFollowing();
    expect(nextStep(following, 'fen_lights')).toEqual({
      text: 'Talk to Mira, who is with you.',
      target: null,
    });
    const fen_lights = {
      ...questState(following, 'fen_lights'),
      status: 'ready_to_turn_in' as const,
    };
    const ready = { ...following, quests: { ...following.quests, fen_lights } };
    expect(nextStep(ready, 'fen_lights').target).toBeNull();
    // The quests of others stay where they are.
    expect(nextStep(following, 'broken_bridge').target).not.toBeNull();
  });
});
